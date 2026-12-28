import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveProductRecord, type ProductSaveInput } from "@/lib/products";
import {
  fetchMyServiceOrders,
  paidServiceIds,
  saveServiceRecord,
  serviceOrderStatusLabel,
  serviceOrdersQueryKey,
  type ServiceOrder,
  type ServiceSaveInput,
} from "@/lib/services";

const supabaseMock = vi.hoisted(() => ({
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: supabaseMock.from },
}));

type ChainResult = { data: unknown; error: { message: string } | null };

function makeChain(result: ChainResult) {
  const chain: Record<string, unknown> = {};
  chain["select"] = vi.fn(() => chain);
  chain["eq"] = vi.fn(() => chain);
  chain["order"] = vi.fn(() => chain);
  chain["update"] = vi.fn(() => chain);
  chain["insert"] = vi.fn(() => chain);
  chain["maybeSingle"] = vi.fn(() => Promise.resolve(result));
  chain["then"] = (
    resolve: (value: ChainResult) => unknown,
    reject?: (reason: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return chain as Record<string, ReturnType<typeof vi.fn>> & PromiseLike<ChainResult>;
}

function productInput(overrides: Partial<ProductSaveInput> = {}): ProductSaveInput {
  return {
    name: "Planilha",
    slug: "planilha",
    description: "Desc",
    type: "planilha_excel",
    price_cents: 9900,
    member_price_cents: null,
    file_path: null,
    cover_url: null,
    active: true,
    payment_method: "hotmart",
    hotmart_checkout_url: " https://pay.hotmart.com/ABC123 ",
    ...overrides,
  };
}

function serviceInput(overrides: Partial<ServiceSaveInput> = {}): ServiceSaveInput {
  return {
    title: "Mentoria",
    slug: "mentoria",
    description: "Desc",
    image_url: null,
    price_cents: 49700,
    sort_order: 1,
    active: true,
    payment_method: "hotmart",
    hotmart_checkout_url: " https://pay.hotmart.com/SVC1 ",
    ...overrides,
  };
}

describe("saveProductRecord", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
  });

  it("salva produto Hotmart no insert preservando o link e devolve o id", async () => {
    const chain = makeChain({ data: { id: "prod-1" }, error: null });
    supabaseMock.from.mockReturnValue(chain);

    const id = await saveProductRecord(null, productInput());
    expect(id).toBe("prod-1");
    expect(supabaseMock.from).toHaveBeenCalledWith("products");
    expect(chain["insert"]).toHaveBeenCalledWith(
      expect.objectContaining({
        payment_method: "hotmart",
        hotmart_checkout_url: "https://pay.hotmart.com/ABC123",
        file_path: null,
      }),
    );
  });

  it("zera hotmart_checkout_url quando meio de pagamento é Mercado Pago e atualiza por id", async () => {
    const chain = makeChain({ data: { id: "prod-9" }, error: null });
    supabaseMock.from.mockReturnValue(chain);

    const id = await saveProductRecord(
      "prod-9",
      productInput({ payment_method: "mercadopago", file_path: "files/a.pdf" }),
    );
    expect(id).toBe("prod-9");
    expect(chain["update"]).toHaveBeenCalledWith(
      expect.objectContaining({ payment_method: "mercadopago", hotmart_checkout_url: null }),
    );
    expect(chain["eq"]).toHaveBeenCalledWith("id", "prod-9");
  });

  it("orienta rodar o SQL quando colunas da Hotmart ainda não existem", async () => {
    const chain = makeChain({
      data: null,
      error: {
        message: "Could not find the 'payment_method' column of 'products' in the schema cache",
      },
    });
    supabaseMock.from.mockReturnValue(chain);

    await expect(saveProductRecord(null, productInput())).rejects.toThrow(
      /sql\/loja-servicos-pagamento-hotmart\.sql/,
    );
  });
});

describe("saveServiceRecord", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
  });

  it("salva serviço Hotmart preservando o link", async () => {
    const chain = makeChain({ data: null, error: null });
    supabaseMock.from.mockReturnValue(chain);

    await saveServiceRecord(null, serviceInput());
    expect(supabaseMock.from).toHaveBeenCalledWith("services");
    expect(chain["insert"]).toHaveBeenCalledWith(
      expect.objectContaining({
        payment_method: "hotmart",
        hotmart_checkout_url: "https://pay.hotmart.com/SVC1",
      }),
    );
  });

  it("salva serviço Mercado Pago sem link da Hotmart e trata colunas ausentes", async () => {
    const okChain = makeChain({ data: null, error: null });
    supabaseMock.from.mockReturnValueOnce(okChain);
    await saveServiceRecord(
      "svc-1",
      serviceInput({ payment_method: "mercadopago", image_url: "" }),
    );
    expect(okChain["update"]).toHaveBeenCalledWith(
      expect.objectContaining({
        payment_method: "mercadopago",
        hotmart_checkout_url: null,
        image_url: null,
      }),
    );
    expect(okChain["eq"]).toHaveBeenCalledWith("id", "svc-1");

    const errChain = makeChain({
      data: null,
      error: { message: "column services.hotmart_checkout_url does not exist" },
    });
    supabaseMock.from.mockReturnValueOnce(errChain);
    await expect(saveServiceRecord(null, serviceInput())).rejects.toThrow(
      /sql\/loja-servicos-pagamento-hotmart\.sql/,
    );
  });
});

describe("service orders helpers", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
  });

  it("serviceOrdersQueryKey, serviceOrderStatusLabel e paidServiceIds", () => {
    expect(serviceOrdersQueryKey("u1")).toEqual(["service-orders", "u1"]);
    expect(serviceOrderStatusLabel("paid")).toBe("Pago");
    expect(serviceOrderStatusLabel("pending")).toBe("Aguardando pagamento");
    expect(serviceOrderStatusLabel("refunded")).toBe("Reembolsado/estornado");
    expect(serviceOrderStatusLabel("canceled")).toBe("Cancelado");

    const orders = [
      { service_id: "s1", status: "paid" },
      { service_id: "s2", status: "pending" },
      { service_id: "s3", status: "refunded" },
    ] as ServiceOrder[];
    expect(paidServiceIds(orders)).toEqual(new Set(["s1"]));
  });

  it("fetchMyServiceOrders retorna [] sem chamar banco se userId vazio", async () => {
    expect(await fetchMyServiceOrders("")).toEqual([]);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it("fetchMyServiceOrders retorna [] quando tabela ainda não existe e repassa outros erros", async () => {
    supabaseMock.from.mockReturnValueOnce(
      makeChain({
        data: null,
        error: { message: 'relation "public.service_orders" does not exist' },
      }),
    );
    expect(await fetchMyServiceOrders("u1")).toEqual([]);

    supabaseMock.from.mockReturnValueOnce(
      makeChain({ data: null, error: { message: "network timeout" } }),
    );
    await expect(fetchMyServiceOrders("u1")).rejects.toThrow("network timeout");

    const rows = [
      {
        id: "o1",
        user_id: "u1",
        service_id: "s1",
        status: "paid",
        provider: "hotmart",
        amount_cents: 1000,
        created_at: "2026-01-01T00:00:00Z",
      },
    ];
    supabaseMock.from.mockReturnValueOnce(makeChain({ data: rows, error: null }));
    expect(await fetchMyServiceOrders("u1")).toEqual(rows);
  });
});
