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
  itemLabel = "programa",
): { valid: true; url: string } | { valid: false; error: string } {
  const normalized = normalizeHotmartCheckoutUrl(input ?? "");
  if (!normalized) {
    return {
      valid: false,
      error: `Cole o link de pagamento da Hotmart deste ${itemLabel}.`,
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

export type HotmartTargetKind = "track" | "product" | "service";

export function hotmartTargetRef(kind: HotmartTargetKind, id: string): string {
  const prefix = kind === "track" ? "t" : kind === "product" ? "p" : "s";
  const compact = id.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${prefix}${compact.slice(0, 28)}`;
}

export function hotmartTrackRef(trackId: string): string {
  return hotmartTargetRef("track", trackId);
}

function buildTrackedHotmartUrl(input: {
  checkoutUrl: string;
  ref: string;
  buyerEmail?: string | null | undefined;
  buyerName?: string | null | undefined;
}): string {
  const validation = validateHotmartCheckoutUrl(input.checkoutUrl);
  if (!validation.valid) throw new Error(validation.error);
  const url = new URL(validation.url);
  url.searchParams.set("xcod", input.ref);
  if (!url.searchParams.get("sck")) url.searchParams.set("sck", input.ref);
  const email = (input.buyerEmail ?? "").trim().toLowerCase();
  if (email && email.includes("@")) url.searchParams.set("email", email);
  const name = (input.buyerName ?? "").trim();
  if (name) url.searchParams.set("name", name);
  return url.toString();
}

export function buildHotmartCheckoutUrl(input: {
  checkoutUrl: string;
  trackId: string;
  buyerEmail?: string | null | undefined;
  buyerName?: string | null | undefined;
}): string {
  return buildTrackedHotmartUrl({
    checkoutUrl: input.checkoutUrl,
    ref: hotmartTrackRef(input.trackId),
    buyerEmail: input.buyerEmail,
    buyerName: input.buyerName,
  });
}

export function buildHotmartItemCheckoutUrl(input: {
  checkoutUrl: string;
  kind: "product" | "service";
  id: string;
  buyerEmail?: string | null | undefined;
  buyerName?: string | null | undefined;
}): string {
  return buildTrackedHotmartUrl({
    checkoutUrl: input.checkoutUrl,
    ref: hotmartTargetRef(input.kind, input.id),
    buyerEmail: input.buyerEmail,
    buyerName: input.buyerName,
  });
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

type HotmartMatchInput = Pick<ParsedHotmartWebhook, "trackingCodes" | "offerCode" | "productUcode">;

function matchesHotmartTrackingRef(ref: string, parsed: HotmartMatchInput): boolean {
  return parsed.trackingCodes.some((code) => code.toLowerCase() === ref);
}

function matchesHotmartCheckoutCodes(
  item: { id: string; hotmart_checkout_url?: string | null | undefined },
  parsed: HotmartMatchInput,
): boolean {
  const checkoutCodes = extractHotmartCheckoutCodes(item.hotmart_checkout_url);
  if (checkoutCodes.length === 0) return false;
  if (parsed.offerCode && checkoutCodes.includes(parsed.offerCode.toLowerCase())) return true;
  if (parsed.productUcode && checkoutCodes.includes(parsed.productUcode.toLowerCase())) return true;
  return false;
}

export function matchesHotmartTrack(
  track: { id: string; hotmart_checkout_url?: string | null | undefined },
  parsed: HotmartMatchInput,
): boolean {
  return (
    matchesHotmartTrackingRef(hotmartTrackRef(track.id), parsed) ||
    matchesHotmartCheckoutCodes(track, parsed)
  );
}

export function matchesHotmartProduct(
  product: { id: string; hotmart_checkout_url?: string | null | undefined },
  parsed: HotmartMatchInput,
): boolean {
  return (
    matchesHotmartTrackingRef(hotmartTargetRef("product", product.id), parsed) ||
    matchesHotmartCheckoutCodes(product, parsed)
  );
}

export function matchesHotmartService(
  service: { id: string; hotmart_checkout_url?: string | null | undefined },
  parsed: HotmartMatchInput,
): boolean {
  return (
    matchesHotmartTrackingRef(hotmartTargetRef("service", service.id), parsed) ||
    matchesHotmartCheckoutCodes(service, parsed)
  );
}

export type HotmartCatalogItem = {
  id: string;
  payment_method?: string | null | undefined;
  hotmart_checkout_url?: string | null | undefined;
};

export type HotmartTarget = {
  kind: HotmartTargetKind;
  id: string;
};

function isHotmartCandidate(item: HotmartCatalogItem): boolean {
  return (
    item.payment_method === HOTMART_PROVIDER ||
    Boolean(item.hotmart_checkout_url && item.hotmart_checkout_url.trim())
  );
}

export function resolveHotmartTarget(
  parsed: HotmartMatchInput,
  catalog: {
    tracks: HotmartCatalogItem[];
    products: HotmartCatalogItem[];
    services: HotmartCatalogItem[];
  },
): HotmartTarget | null {
  const groups: { kind: HotmartTargetKind; items: HotmartCatalogItem[] }[] = [
    { kind: "track", items: catalog.tracks.filter(isHotmartCandidate) },
    { kind: "product", items: catalog.products.filter(isHotmartCandidate) },
    { kind: "service", items: catalog.services.filter(isHotmartCandidate) },
  ];

  for (const group of groups) {
    const byRef = group.items.find((item) =>
      matchesHotmartTrackingRef(hotmartTargetRef(group.kind, item.id), parsed),
    );
    if (byRef) return { kind: group.kind, id: byRef.id };
  }

  for (const group of groups) {
    const byCheckoutCode = group.items.find((item) => matchesHotmartCheckoutCodes(item, parsed));
    if (byCheckoutCode) return { kind: group.kind, id: byCheckoutCode.id };
  }

  return null;
}

export function hotmartTargetColumn(kind: HotmartTargetKind): string {
  if (kind === "track") return "track_id";
  if (kind === "product") return "product_id";
  return "service_id";
}

export function buildHotmartPendingRow(
  target: HotmartTarget,
  input: { email: string; status: string; transaction: string; amountCents: number },
): Record<string, unknown> {
  return {
    email: input.email.trim().toLowerCase(),
    track_id: target.kind === "track" ? target.id : null,
    product_id: target.kind === "product" ? target.id : null,
    service_id: target.kind === "service" ? target.id : null,
    status: input.status,
    provider_payment_intent_id: input.transaction || null,
    amount_cents: input.amountCents,
  };
}
