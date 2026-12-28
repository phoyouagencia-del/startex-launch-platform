import { supabase } from "@/integrations/supabase/client";
import type { ProgramPaymentMethod } from "@/lib/hotmart";

export type Service = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  image_url: string | null;
  price_cents: number;
  active: boolean;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
  payment_method?: string | null;
  hotmart_checkout_url?: string | null;
};

export type ServiceOrderStatus = "pending" | "paid" | "canceled" | "refunded";

export type ServiceOrder = {
  id: string;
  user_id: string;
  service_id: string;
  status: ServiceOrderStatus;
  provider: string | null;
  provider_session_id?: string | null;
  provider_payment_intent_id?: string | null;
  amount_cents: number;
  buyer_email?: string | null;
  created_at: string;
  updated_at?: string;
};

export type ServiceSaveInput = {
  title: string;
  slug: string;
  description: string;
  image_url: string | null;
  price_cents: number;
  sort_order: number;
  active: boolean;
  payment_method: ProgramPaymentMethod;
  hotmart_checkout_url: string | null;
};

export const SERVICE_ORDERS_TABLE = "service_orders";

export const serviceOrdersQueryKey = (userId: string) => ["service-orders", userId] as const;

type ServiceDbResult = { data: unknown; error: { message: string } | null };
type ServiceDbChain = PromiseLike<ServiceDbResult> & {
  eq(column: string, value: unknown): ServiceDbChain;
  order(column: string, options?: { ascending?: boolean }): ServiceDbChain;
  select(columns?: string): ServiceDbChain;
};
type ServiceDb = {
  from(table: string): {
    select(columns?: string): ServiceDbChain;
    insert(row: Record<string, unknown>): ServiceDbChain;
    update(row: Record<string, unknown>): ServiceDbChain;
  };
};

const serviceDb = supabase as unknown as ServiceDb;

export function serviceOrderStatusLabel(status: string): string {
  switch (status) {
    case "paid":
      return "Pago";
    case "pending":
      return "Aguardando pagamento";
    case "canceled":
      return "Cancelado";
    case "refunded":
      return "Reembolsado/estornado";
    default:
      return status;
  }
}

export function paidServiceIds(orders: Pick<ServiceOrder, "service_id" | "status">[]): Set<string> {
  return new Set(orders.filter((o) => o.status === "paid").map((o) => o.service_id));
}

export async function fetchMyServiceOrders(userId: string): Promise<ServiceOrder[]> {
  if (!userId) return [];
  const { data, error } = await serviceDb
    .from(SERVICE_ORDERS_TABLE)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    if (/service_orders|does not exist|schema cache|42P01/i.test(error.message)) return [];
    throw new Error(error.message);
  }
  return (Array.isArray(data) ? data : []) as ServiceOrder[];
}

export async function fetchAdminServiceOrders(): Promise<ServiceOrder[]> {
  const { data, error } = await serviceDb
    .from(SERVICE_ORDERS_TABLE)
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    if (/service_orders|does not exist|schema cache|42P01/i.test(error.message)) return [];
    throw new Error(error.message);
  }
  return (Array.isArray(data) ? data : []) as ServiceOrder[];
}

export async function saveServiceRecord(id: string | null, input: ServiceSaveInput): Promise<void> {
  const paymentMethod: ProgramPaymentMethod =
    input.payment_method === "hotmart" ? "hotmart" : "mercadopago";
  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    slug: input.slug.trim(),
    description: input.description,
    image_url: input.image_url || null,
    price_cents: Math.max(0, Math.round(input.price_cents)),
    sort_order: Number.isFinite(input.sort_order) ? input.sort_order : 0,
    active: input.active,
    payment_method: paymentMethod,
    hotmart_checkout_url:
      paymentMethod === "hotmart" ? input.hotmart_checkout_url?.trim() || null : null,
  };

  const query = id
    ? serviceDb.from("services").update(payload).eq("id", id)
    : serviceDb.from("services").insert(payload);
  const { error } = await query;
  if (error) {
    if (/payment_method|hotmart_checkout_url/i.test(error.message)) {
      throw new Error(
        "As colunas de pagamento da Hotmart ainda não existem na tabela de serviços. Execute o script sql/loja-servicos-pagamento-hotmart.sql no SQL Editor do Supabase.",
      );
    }
    throw new Error(error.message || "Erro ao salvar serviço.");
  }
}
