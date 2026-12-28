import { describe, expect, it } from "vitest";
import {
  buildHotmartCheckoutUrl,
  buildHotmartItemCheckoutUrl,
  buildHotmartPendingRow,
  extractHotmartCheckoutCodes,
  hotmartStatusForEvent,
  hotmartTargetColumn,
  hotmartTargetRef,
  hotmartTokenFromHeaders,
  hotmartTrackRef,
  hotmartWebhookUrl,
  isValidHotmartCheckoutUrl,
  matchesHotmartProduct,
  matchesHotmartService,
  matchesHotmartTrack,
  parseHotmartWebhookPayload,
  programPaymentMethod,
  programPaymentMethodLabel,
  resolveHotmartTarget,
  validateHotmartCheckoutUrl,
} from "@/lib/hotmart";

const TRACK_ID = "12345678-90ab-cdef-1234-567890abcdef";

function samplePayload(overrides: Record<string, unknown> = {}) {
  return {
    id: "evt_1",
    creation_date: 1767225600000,
    event: "PURCHASE_APPROVED",
    version: "2.0.0",
    data: {
      product: { id: 98765, ucode: "prod-ucode-1", name: "Programa X" },
      buyer: { email: "  Comprador@Exemplo.COM ", name: "Ana" },
      purchase: {
        transaction: "HP1234567890",
        status: "APPROVED",
        price: { value: 297.9, currency_code: "BRL" },
        offer: { code: "K2pasun0" },
        hottok: "tok-do-corpo",
        origin: { xcod: hotmartTrackRef(TRACK_ID) },
      },
    },
    ...overrides,
  };
}

describe("programPaymentMethod", () => {
  it("defaults to mercadopago when missing or unknown", () => {
    expect(programPaymentMethod({})).toBe("mercadopago");
    expect(programPaymentMethod({ payment_method: null })).toBe("mercadopago");
    expect(programPaymentMethod({ payment_method: "pix" })).toBe("mercadopago");
  });

  it("returns hotmart and labels both methods", () => {
    expect(programPaymentMethod({ payment_method: "hotmart" })).toBe("hotmart");
    expect(programPaymentMethodLabel("hotmart")).toBe("Hotmart");
    expect(programPaymentMethodLabel("mercadopago")).toBe("Mercado Pago");
  });
});

describe("validateHotmartCheckoutUrl", () => {
  it("accepts official Hotmart checkout links and normalizes missing protocol", () => {
    expect(validateHotmartCheckoutUrl("https://pay.hotmart.com/A123456789B")).toEqual({
      valid: true,
      url: "https://pay.hotmart.com/A123456789B",
    });
    expect(validateHotmartCheckoutUrl("pay.hotmart.com/A123456789B")).toEqual({
      valid: true,
      url: "https://pay.hotmart.com/A123456789B",
    });
    expect(isValidHotmartCheckoutUrl("https://pay.hotmart.com/?off=qeaav90i")).toBe(true);
    expect(isValidHotmartCheckoutUrl("https://checkout.hotmart.com/xyz")).toBe(true);
  });

  it("rejects empty, non-https, affiliate hotlinks and unrelated domains", () => {
    expect(validateHotmartCheckoutUrl("").valid).toBe(false);
    expect(validateHotmartCheckoutUrl("http://pay.hotmart.com/ABC").valid).toBe(false);
    expect(validateHotmartCheckoutUrl("https://go.hotmart.com/ABC").valid).toBe(false);
    expect(validateHotmartCheckoutUrl("https://google.com/ABC").valid).toBe(false);
    expect(validateHotmartCheckoutUrl("https://pay.hotmart.com/").valid).toBe(false);
    expect(validateHotmartCheckoutUrl("javascript:alert(1)").valid).toBe(false);
  });
});

describe("buildHotmartCheckoutUrl", () => {
  it("sets xcod/sck tracking codes and pre-fills buyer data while keeping UTMs", () => {
    const link = buildHotmartCheckoutUrl({
      checkoutUrl:
        "https://pay.hotmart.com/E90873427E?off=qeaav90i&utm_source=instagram&sck=campanha",
      trackId: TRACK_ID,
      buyerEmail: " Aluno@Email.com ",
      buyerName: "Maria Silva",
    });
    const url = new URL(link);
    expect(url.searchParams.get("xcod")).toBe(hotmartTrackRef(TRACK_ID));
    expect(url.searchParams.get("sck")).toBe("campanha");
    expect(url.searchParams.get("utm_source")).toBe("instagram");
    expect(url.searchParams.get("off")).toBe("qeaav90i");
    expect(url.searchParams.get("email")).toBe("aluno@email.com");
    expect(url.searchParams.get("name")).toBe("Maria Silva");
  });

  it("sets sck when missing and throws for invalid link", () => {
    const link = new URL(
      buildHotmartCheckoutUrl({ checkoutUrl: "https://pay.hotmart.com/ABC123", trackId: TRACK_ID }),
    );
    expect(link.searchParams.get("sck")).toBe(hotmartTrackRef(TRACK_ID));
    expect(hotmartTrackRef(TRACK_ID)).toMatch(/^t[a-z0-9]{28}$/);
    expect(hotmartTrackRef(TRACK_ID).length).toBeLessThanOrEqual(30);
    expect(() => buildHotmartCheckoutUrl({ checkoutUrl: "invalido", trackId: TRACK_ID })).toThrow();
  });

  it("extracts candidate codes from checkout URL and webhook URL helper trims slashes", () => {
    expect(
      extractHotmartCheckoutCodes("https://pay.hotmart.com/E90873427E?off=qeaav90i").sort(),
    ).toEqual(["e90873427e", "qeaav90i"]);
    expect(hotmartWebhookUrl("https://app.lovable.app/")).toBe(
      "https://app.lovable.app/api/public/hotmart-webhook",
    );
  });
});

describe("hotmartStatusForEvent", () => {
  it("grants on approved/complete and revokes on refund/cancel/chargeback", () => {
    expect(hotmartStatusForEvent("PURCHASE_APPROVED")).toBe("paid");
    expect(hotmartStatusForEvent("PURCHASE_COMPLETE")).toBe("paid");
    expect(hotmartStatusForEvent("PURCHASE_REFUNDED")).toBe("refunded");
    expect(hotmartStatusForEvent("PURCHASE_CHARGEBACK")).toBe("refunded");
    expect(hotmartStatusForEvent("PURCHASE_CANCELED")).toBe("canceled");
    expect(hotmartStatusForEvent("PURCHASE_EXPIRED")).toBe("canceled");
    expect(hotmartStatusForEvent("PURCHASE_BILLET_PRINTED")).toBeNull();
    expect(hotmartStatusForEvent("PURCHASE_DELAYED")).toBeNull();
    expect(hotmartStatusForEvent("CART_ABANDONMENT")).toBeNull();
  });
});

describe("parseHotmartWebhookPayload", () => {
  it("extracts buyer, transaction, price, offer, tracking and hottok from v2 payload", () => {
    const parsed = parseHotmartWebhookPayload(samplePayload());
    expect(parsed).not.toBeNull();
    expect(parsed?.email).toBe("comprador@exemplo.com");
    expect(parsed?.transaction).toBe("HP1234567890");
    expect(parsed?.amountCents).toBe(29790);
    expect(parsed?.offerCode).toBe("k2pasun0");
    expect(parsed?.payloadToken).toBe("tok-do-corpo");
    expect(parsed?.trackingCodes).toContain(hotmartTrackRef(TRACK_ID));
  });

  it("handles sparse payloads and rejects invalid envelopes", () => {
    const sparse = parseHotmartWebhookPayload({
      event: "PURCHASE_REFUNDED",
      data: { buyer: { email: "a@b.com" }, purchase: { status: "REFUNDED" } },
    });
    expect(sparse?.amountCents).toBe(0);
    expect(sparse?.offerCode).toBe("");
    expect(sparse?.trackingCodes).toEqual([]);
    expect(parseHotmartWebhookPayload(null)).toBeNull();
    expect(parseHotmartWebhookPayload("texto")).toBeNull();
    expect(parseHotmartWebhookPayload({ event: "PURCHASE_APPROVED" })).toBeNull();
  });

  it("prefers X-HOTMART-HOTTOK header and falls back to payload token", () => {
    const withHeader = new Headers({ "x-hotmart-hottok": " do-header " });
    expect(hotmartTokenFromHeaders(withHeader, "do-corpo")).toBe("do-header");
    expect(hotmartTokenFromHeaders(new Headers(), " do-corpo ")).toBe("do-corpo");
  });
});

describe("matchesHotmartTrack", () => {
  it("matches by xcod tracking ref", () => {
    const parsed = parseHotmartWebhookPayload(samplePayload())!;
    expect(matchesHotmartTrack({ id: TRACK_ID, hotmart_checkout_url: null }, parsed)).toBe(true);
    expect(
      matchesHotmartTrack(
        { id: "99999999-0000-0000-0000-000000000000", hotmart_checkout_url: null },
        parsed,
      ),
    ).toBe(false);
  });

  it("falls back to offer code or product ucode matching checkout URL codes", () => {
    const base = {
      trackingCodes: [],
      offerCode: "k2pasun0",
      productUcode: "",
    };
    expect(
      matchesHotmartTrack(
        { id: TRACK_ID, hotmart_checkout_url: "https://pay.hotmart.com/k2pasun0?off=other" },
        base,
      ),
    ).toBe(true);
    expect(
      matchesHotmartTrack(
        { id: TRACK_ID, hotmart_checkout_url: "https://pay.hotmart.com/X?off=k2pasun0" },
        base,
      ),
    ).toBe(true);
    expect(
      matchesHotmartTrack(
        { id: TRACK_ID, hotmart_checkout_url: "https://pay.hotmart.com/OUTRO" },
        base,
      ),
    ).toBe(false);
    expect(
      matchesHotmartTrack(
        { id: TRACK_ID, hotmart_checkout_url: "https://pay.hotmart.com/prod-ucode-1" },
        { trackingCodes: [], offerCode: "", productUcode: "prod-ucode-1" },
      ),
    ).toBe(true);
  });
});

describe("Hotmart para Loja (produtos) e Serviços", () => {
  const PRODUCT_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const SERVICE_ID = "11111111-2222-3333-4444-555555555555";

  it("validateHotmartCheckoutUrl personaliza o rótulo do item no erro", () => {
    const produto = validateHotmartCheckoutUrl("", "produto");
    const servico = validateHotmartCheckoutUrl("", "serviço");
    expect(!produto.valid && produto.error).toContain("deste produto");
    expect(!servico.valid && servico.error).toContain("deste serviço");
    expect(validateHotmartCheckoutUrl("https://go.hotmart.com/ABC").valid).toBe(false);
  });

  it("hotmartTargetRef usa prefixos distintos e tamanho compatível com xcod", () => {
    expect(hotmartTargetRef("track", TRACK_ID)).toBe(hotmartTrackRef(TRACK_ID));
    expect(hotmartTargetRef("product", PRODUCT_ID)).toMatch(/^p[a-z0-9]{28}$/);
    expect(hotmartTargetRef("service", SERVICE_ID)).toMatch(/^s[a-z0-9]{28}$/);
    expect(hotmartTargetRef("product", PRODUCT_ID).length).toBeLessThanOrEqual(29);
    expect(hotmartTargetColumn("track")).toBe("track_id");
    expect(hotmartTargetColumn("product")).toBe("product_id");
    expect(hotmartTargetColumn("service")).toBe("service_id");
  });

  it("buildHotmartItemCheckoutUrl gera link rastreável de produto e de serviço", () => {
    const link = new URL(
      buildHotmartItemCheckoutUrl({
        checkoutUrl: "https://pay.hotmart.com/A123456789B?off=qeaav90i&sck=origem",
        kind: "product",
        id: PRODUCT_ID,
        buyerEmail: " Comprador@Email.com ",
        buyerName: "João",
      }),
    );
    expect(link.searchParams.get("xcod")).toBe(hotmartTargetRef("product", PRODUCT_ID));
    expect(link.searchParams.get("sck")).toBe("origem");
    expect(link.searchParams.get("off")).toBe("qeaav90i");
    expect(link.searchParams.get("email")).toBe("comprador@email.com");
    expect(link.searchParams.get("name")).toBe("João");

    const serviceLink = new URL(
      buildHotmartItemCheckoutUrl({
        checkoutUrl: "https://pay.hotmart.com/S123",
        kind: "service",
        id: SERVICE_ID,
      }),
    );
    expect(serviceLink.searchParams.get("xcod")).toBe(hotmartTargetRef("service", SERVICE_ID));
    expect(serviceLink.searchParams.get("sck")).toBe(hotmartTargetRef("service", SERVICE_ID));
    expect(() =>
      buildHotmartItemCheckoutUrl({
        checkoutUrl: "https://go.hotmart.com/A1",
        kind: "service",
        id: SERVICE_ID,
      }),
    ).toThrow();
  });

  it("matchesHotmartProduct e matchesHotmartService reconhecem ref e link", () => {
    expect(
      matchesHotmartProduct(
        { id: PRODUCT_ID, hotmart_checkout_url: null },
        {
          trackingCodes: [hotmartTargetRef("product", PRODUCT_ID)],
          offerCode: "",
          productUcode: "",
        },
      ),
    ).toBe(true);
    expect(
      matchesHotmartService(
        { id: SERVICE_ID, hotmart_checkout_url: "https://pay.hotmart.com/S999?off=off12" },
        { trackingCodes: [], offerCode: "off12", productUcode: "" },
      ),
    ).toBe(true);
  });

  it("resolveHotmartTarget prioriza xcod sobre fallback de oferta e identifica o tipo correto", () => {
    const sharedUrl = "https://pay.hotmart.com/SHARED1?off=offshared";
    const catalog = {
      tracks: [{ id: TRACK_ID, payment_method: "hotmart", hotmart_checkout_url: sharedUrl }],
      products: [{ id: PRODUCT_ID, payment_method: "hotmart", hotmart_checkout_url: sharedUrl }],
      services: [{ id: SERVICE_ID, payment_method: "hotmart", hotmart_checkout_url: sharedUrl }],
    };

    expect(
      resolveHotmartTarget(
        {
          trackingCodes: [hotmartTargetRef("service", SERVICE_ID)],
          offerCode: "offshared",
          productUcode: "",
        },
        catalog,
      ),
    ).toEqual({ kind: "service", id: SERVICE_ID });

    expect(
      resolveHotmartTarget(
        {
          trackingCodes: [hotmartTargetRef("product", PRODUCT_ID)],
          offerCode: "offshared",
          productUcode: "",
        },
        catalog,
      ),
    ).toEqual({ kind: "product", id: PRODUCT_ID });

    expect(
      resolveHotmartTarget(
        { trackingCodes: [], offerCode: "offshared", productUcode: "" },
        catalog,
      ),
    ).toEqual({ kind: "track", id: TRACK_ID });
  });

  it("resolveHotmartTarget casa por oferta/código do link quando não há ref e ignora itens só MP", () => {
    const catalog = {
      tracks: [],
      products: [
        {
          id: PRODUCT_ID,
          payment_method: "hotmart",
          hotmart_checkout_url: "https://pay.hotmart.com/HP100?off=promo1",
        },
      ],
      services: [
        {
          id: SERVICE_ID,
          payment_method: "hotmart",
          hotmart_checkout_url: "https://pay.hotmart.com/HS200",
        },
      ],
    };
    expect(
      resolveHotmartTarget({ trackingCodes: [], offerCode: "promo1", productUcode: "" }, catalog),
    ).toEqual({ kind: "product", id: PRODUCT_ID });
    expect(
      resolveHotmartTarget({ trackingCodes: [], offerCode: "hs200", productUcode: "" }, catalog),
    ).toEqual({ kind: "service", id: SERVICE_ID });
    expect(
      resolveHotmartTarget(
        { trackingCodes: [], offerCode: "ucode1", productUcode: "hs200" },
        catalog,
      ),
    ).toEqual({ kind: "service", id: SERVICE_ID });

    const onlyMercadoPago = {
      tracks: [],
      products: [{ id: PRODUCT_ID, payment_method: "mercadopago", hotmart_checkout_url: null }],
      services: [{ id: SERVICE_ID, payment_method: "mercadopago", hotmart_checkout_url: null }],
    };
    expect(
      resolveHotmartTarget(
        {
          trackingCodes: [hotmartTargetRef("product", PRODUCT_ID)],
          offerCode: "",
          productUcode: "",
        },
        onlyMercadoPago,
      ),
    ).toBeNull();
    expect(
      resolveHotmartTarget(
        { trackingCodes: [], offerCode: "inexistente", productUcode: "" },
        catalog,
      ),
    ).toBeNull();
  });

  it("buildHotmartPendingRow preenche apenas a coluna do alvo e normaliza dados", () => {
    expect(
      buildHotmartPendingRow(
        { kind: "product", id: PRODUCT_ID },
        { email: "  COMPRADOR@Email.com ", status: "paid", transaction: "HP1", amountCents: 9900 },
      ),
    ).toEqual({
      email: "comprador@email.com",
      track_id: null,
      product_id: PRODUCT_ID,
      service_id: null,
      status: "paid",
      provider_payment_intent_id: "HP1",
      amount_cents: 9900,
    });

    const serviceRow = buildHotmartPendingRow(
      { kind: "service", id: SERVICE_ID },
      { email: "a@b.com", status: "canceled", transaction: "", amountCents: 0 },
    );
    expect(serviceRow["service_id"]).toBe(SERVICE_ID);
    expect(serviceRow["product_id"]).toBeNull();
    expect(serviceRow["provider_payment_intent_id"]).toBeNull();
  });
});
