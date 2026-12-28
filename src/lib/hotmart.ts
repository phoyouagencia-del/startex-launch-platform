export type ProgramPaymentMethod = "mercadopago" | "hotmart";

export const HOTMART_PROVIDER = "hotmart";
export const HOTMART_WEBHOOK_PATH = "/api/public/hotmart-webhook";

export type ProgramPaymentExtras = {
  payment_method?: string | null;
  hotmart_checkout_url?: string | null;
};

export function programPaymentMethod(program: ProgramPaymentExtras): ProgramPaymentMethod {
  return program.payment_method === "hotmart" ? "hotmart" : "mercadopago";
}

export function programPaymentMethodLabel(method: ProgramPaymentMethod): string {
  return method === "hotmart" ? "Hotmart" : "Mercado Pago";
}

export function hotmartWebhookUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}${HOTMART_WEBHOOK_PATH}`;
}

export function normalizeHotmartCheckoutUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

export function validateHotmartCheckoutUrl(
  input: string | null | undefined,
): { valid: true; url: string } | { valid: false; error: string } {
  const normalized = normalizeHotmartCheckoutUrl(input ?? "");
  if (!normalized) {
    return {
      valid: false,
      error: "Cole o link de pagamento da Hotmart deste programa.",
    };
  }
  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    return { valid: false, error: "Informe uma URL válida para o checkout da Hotmart." };
  }
  if (url.protocol !== "https:") {
    return { valid: false, error: "O link da Hotmart deve começar com https://" };
  }
  const host = url.hostname.toLowerCase();
  if (host === "go.hotmart.com") {
    return {
      valid: false,
      error: "Use o link direto de pagamento (pay.hotmart.com/...), e não o Hotlink de afiliado.",
    };
  }
  if (host !== "pay.hotmart.com" && host !== "checkout.hotmart.com") {
    return {
      valid: false,
      error: "O link deve ser da página de pagamento da Hotmart (https://pay.hotmart.com/...).",
    };
  }
  const firstSegment = url.pathname.split("/").filter(Boolean)[0] ?? "";
  if (!firstSegment && !url.searchParams.get("off")) {
    return {
      valid: false,
      error: "Informe o link completo do checkout, incluindo o código após pay.hotmart.com/.",
    };
  }
  return { valid: true, url: url.toString() };
}

export function isValidHotmartCheckoutUrl(input: string | null | undefined): boolean {
  return validateHotmartCheckoutUrl(input).valid;
}

export function extractHotmartCheckoutCodes(input: string | null | undefined): string[] {
  if (!input) return [];
  const result = validateHotmartCheckoutUrl(input);
  if (!result.valid) return [];
  const url = new URL(result.url);
  const codes = new Set<string>();
  const segment = (url.pathname.split("/").filter(Boolean)[0] ?? "").toLowerCase();
  if (/^[a-z0-9-]{1,64}$/i.test(segment)) codes.add(segment);
  const offer = (url.searchParams.get("off") ?? "").trim().toLowerCase();
  if (offer) codes.add(offer);
  return Array.from(codes);
}

export function hotmartTrackRef(trackId: string): string {
  const compact = trackId.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `t${compact.slice(0, 28)}`;
}

export function buildHotmartCheckoutUrl(input: {
  checkoutUrl: string;
  trackId: string;
  buyerEmail?: string | null | undefined;
  buyerName?: string | null | undefined;
}): string {
  const validation = validateHotmartCheckoutUrl(input.checkoutUrl);
  if (!validation.valid) throw new Error(validation.error);
  const url = new URL(validation.url);
  const ref = hotmartTrackRef(input.trackId);
  url.searchParams.set("xcod", ref);
  if (!url.searchParams.get("sck")) url.searchParams.set("sck", ref);
  const email = (input.buyerEmail ?? "").trim().toLowerCase();
  if (email && email.includes("@")) url.searchParams.set("email", email);
  const name = (input.buyerName ?? "").trim();
  if (name) url.searchParams.set("name", name);
  return url.toString();
}

export type HotmartPurchaseStatus = "paid" | "refunded" | "canceled";

export function hotmartStatusForEvent(event: string): HotmartPurchaseStatus | null {
  switch (event) {
    case "PURCHASE_APPROVED":
    case "PURCHASE_COMPLETE":
      return "paid";
    case "PURCHASE_REFUNDED":
    case "PURCHASE_CHARGEBACK":
      return "refunded";
    case "PURCHASE_CANCELED":
    case "PURCHASE_EXPIRED":
      return "canceled";
    default:
      return null;
  }
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export type ParsedHotmartWebhook = {
  event: string;
  email: string;
  transaction: string;
  amountCents: number;
  offerCode: string;
  productUcode: string;
  trackingCodes: string[];
  payloadToken: string;
};

export function parseHotmartWebhookPayload(payload: unknown): ParsedHotmartWebhook | null {
  const root = asRecord(payload);
  if (!root) return null;
  const event = asText(root["event"]);
  const data = asRecord(root["data"]);
  if (!event || !data) return null;

  const buyer = asRecord(data["buyer"]);
  const product = asRecord(data["product"]);
  const purchase = asRecord(data["purchase"]);
  const origin = purchase ? asRecord(purchase["origin"]) : null;
  const tracking = purchase ? asRecord(purchase["tracking"]) : null;
  const offer = purchase ? asRecord(purchase["offer"]) : null;
  const price = purchase ? asRecord(purchase["price"]) : null;

  const trackingCandidates = [
    origin?.["xcod"],
    origin?.["sck"],
    tracking?.["source_sck"],
    tracking?.["external_code"],
    purchase?.["sck"],
  ];
  const trackingCodes = Array.from(
    new Set(trackingCandidates.map(asText).filter((value) => value.length > 0)),
  );

  const rawAmount = price ? price["value"] : undefined;
  const amount = typeof rawAmount === "number" && Number.isFinite(rawAmount) ? rawAmount : 0;

  return {
    event,
    email: (buyer ? asText(buyer["email"]) : "").toLowerCase(),
    transaction: purchase ? asText(purchase["transaction"]) : "",
    amountCents: Math.max(0, Math.round(amount * 100)),
    offerCode: (offer ? asText(offer["code"]) : "").toLowerCase(),
    productUcode: (product ? asText(product["ucode"]) : "").toLowerCase(),
    trackingCodes,
    payloadToken: purchase ? asText(purchase["hottok"]) : "",
  };
}

export function hotmartTokenFromHeaders(headers: Headers, payloadToken: string): string {
  return (headers.get("x-hotmart-hottok") ?? "").trim() || payloadToken.trim();
}

export function matchesHotmartTrack(
  track: { id: string; hotmart_checkout_url?: string | null },
  parsed: Pick<ParsedHotmartWebhook, "trackingCodes" | "offerCode" | "productUcode">,
): boolean {
  const ref = hotmartTrackRef(track.id);
  for (const code of parsed.trackingCodes) {
    if (code.toLowerCase() === ref) return true;
  }
  const checkoutCodes = extractHotmartCheckoutCodes(track.hotmart_checkout_url);
  if (checkoutCodes.length === 0) return false;
  if (parsed.offerCode && checkoutCodes.includes(parsed.offerCode.toLowerCase())) return true;
  if (parsed.productUcode && checkoutCodes.includes(parsed.productUcode.toLowerCase())) return true;
  return false;
}
