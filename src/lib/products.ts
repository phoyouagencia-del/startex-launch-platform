import { supabase } from "@/integrations/supabase/client";
import type { ProgramPaymentMethod } from "@/lib/hotmart";

export type ProductType = "ebook_pdf" | "planilha_excel" | "apresentacao_ppt" | "ferramenta_html";

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price_cents: number;
  member_price_cents: number | null;
  type: ProductType;
  file_path: string | null;
  cover_url: string | null;
  active: boolean;
  created_at?: string;
  mercadopago_preference_id?: string | null;
  mercadopago_member_preference_id?: string | null;
  mercadopago_synced_at?: string | null;
  payment_method?: string | null;
  hotmart_checkout_url?: string | null;
};

export type OrderStatus = "pending" | "paid" | "canceled" | "refunded";

export type Order = {
  id: string;
  user_id: string;
  product_id: string;
  status: OrderStatus;
  provider: string | null;
  provider_session_id: string | null;
  provider_payment_intent_id: string | null;
  amount_cents: number | null;
  created_at: string;
  updated_at?: string;
  buyer_email?: string | null;
  product?: Product | null;
};

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  ebook_pdf: "Ebook (PDF)",
  planilha_excel: "Planilha Excel",
  apresentacao_ppt: "Apresentação PowerPoint",
  ferramenta_html: "Ferramenta online",
};

export const PRODUCT_FILTERS: { value: "todos" | ProductType; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "ebook_pdf", label: "Ebooks" },
  { value: "planilha_excel", label: "Planilhas Excel" },
  { value: "apresentacao_ppt", label: "Apresentações PowerPoint" },
  { value: "ferramenta_html", label: "Ferramentas online" },
];

export function productTypeLabel(type: string): string {
  return PRODUCT_TYPE_LABEL[type as ProductType] ?? type;
}

export function effectivePriceCents(
  product: Pick<Product, "price_cents" | "member_price_cents">,
  hasActiveSubscription: boolean,
): number {
  if (hasActiveSubscription && typeof product.member_price_cents === "number")
    return product.member_price_cents;
  return product.price_cents;
}

export function isDownloadableProduct(type: string): boolean {
  return type === "ebook_pdf" || type === "planilha_excel" || type === "apresentacao_ppt";
}

export type ProductSaveInput = {
  name: string;
  slug: string;
  description: string;
  type: ProductType;
  price_cents: number;
  member_price_cents: number | null;
  file_path: string | null;
  cover_url: string | null;
  active: boolean;
  payment_method: ProgramPaymentMethod;
  hotmart_checkout_url: string | null;
};

type ProductWriteResult = { data: unknown; error: { message: string } | null };
type ProductWriteChain = PromiseLike<ProductWriteResult> & {
  eq(column: string, value: unknown): ProductWriteChain;
  select(columns?: string): ProductWriteChain;
  maybeSingle(): PromiseLike<ProductWriteResult>;
};
type ProductWriteDb = {
  from(table: string): {
    insert(row: Record<string, unknown>): ProductWriteChain;
    update(row: Record<string, unknown>): ProductWriteChain;
  };
};

const productWriteDb = supabase as unknown as ProductWriteDb;

export async function saveProductRecord(
  id: string | null,
  input: ProductSaveInput,
): Promise<string> {
  const paymentMethod: ProgramPaymentMethod =
    input.payment_method === "hotmart" ? "hotmart" : "mercadopago";
  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    slug: input.slug.trim(),
    description: input.description,
    type: input.type,
    price_cents: Math.max(0, Math.round(input.price_cents)),
    member_price_cents: input.member_price_cents,
    file_path: input.file_path || null,
    cover_url: input.cover_url || null,
    active: input.active,
    payment_method: paymentMethod,
    hotmart_checkout_url:
      paymentMethod === "hotmart" ? input.hotmart_checkout_url?.trim() || null : null,
  };

  const query = id
    ? productWriteDb.from("products").update(payload).eq("id", id)
    : productWriteDb.from("products").insert(payload);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) throw saveProductError(error);
  const savedId = (data as { id?: string } | null)?.id ?? id;
  if (!savedId) throw new Error("Produto salvo, mas sem ID retornado.");
  return savedId;
}

function saveProductError(error: { message: string }): Error {
  if (/payment_method|hotmart_checkout_url/i.test(error.message)) {
    return new Error(
      "As colunas de pagamento da Hotmart ainda não existem na tabela de produtos. Execute o script sql/loja-servicos-pagamento-hotmart.sql no SQL Editor do Supabase.",
    );
  }
  return new Error(error.message || "Erro ao salvar produto.");
}
