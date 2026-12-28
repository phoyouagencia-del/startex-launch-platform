import { supabase } from "@/integrations/supabase/client";
import type { ProgramPaymentMethod } from "@/lib/hotmart";

type QueryResult = { data: unknown; error: { message: string } | null };
type SelectChain = PromiseLike<QueryResult> & {
  eq(column: string, value: unknown): SelectChain;
};
type FilterChain = PromiseLike<QueryResult> & {
  eq(column: string, value: unknown): FilterChain;
};
type Db = {
  from(table: string): {
    select(columns?: string): SelectChain;
    insert(row: Record<string, unknown>): PromiseLike<QueryResult>;
    update(row: Record<string, unknown>): FilterChain;
    delete(): FilterChain;
  };
};

// A tabela course_purchases e as colunas novas de tracks ainda não estão nos
// tipos gerados do Supabase; usamos um cliente "soltar" para essas operações.
const db = supabase as unknown as Db;

export const COURSE_PURCHASES_TABLE = "course_purchases";

export const purchasesQueryKey = (userId: string) => ["course-purchases", userId] as const;

export type ProgramModality = "online" | "presencial";

export type ProgramExtras = {
  price_cents?: number | null;
  professor?: string | null;
  full_description?: string | null;
  curriculum?: unknown;
  modality?: string | null;
  payment_method?: string | null;
  hotmart_checkout_url?: string | null;
};

export type ProgramInput = {
  title: string;
  description: string;
  full_description: string;
  professor: string;
  price_cents: number;
  curriculum: string[];
  cover_url: string | null;
  published: boolean;
  modality: ProgramModality;
  payment_method?: ProgramPaymentMethod;
  hotmart_checkout_url?: string | null;
};

export function programModality(program: ProgramExtras): ProgramModality {
  return program.modality === "presencial" ? "presencial" : "online";
}

export function programModalityLabel(modality: ProgramModality): string {
  return modality === "presencial" ? "Presencial" : "Online";
}

export function programPriceCents(program: ProgramExtras): number {
  const value = program.price_cents;
  return typeof value === "number" && value > 0 ? value : 0;
}

export function programProfessor(program: ProgramExtras): string {
  return typeof program.professor === "string" ? program.professor.trim() : "";
}

export function programFullDescription(program: ProgramExtras): string {
  const full = program.full_description;
  if (typeof full === "string" && full.trim()) return full;
  const short = (program as { description?: unknown }).description;
  return typeof short === "string" ? short : "";
}

export function parseCurriculum(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      // segue como lista por linha
    }
  }
  return value
    .split("\n")
    .map((line) => line.trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean);
}

export function programCurriculum(program: ProgramExtras): string[] {
  const value = program.curriculum;
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") return parseCurriculum(value);
  return [];
}

export function curriculumToText(value: unknown): string {
  if (Array.isArray(value)) return value.map((item) => String(item)).join("\n");
  if (typeof value === "string") return value;
  return "";
}

export function priceToCents(value: string): number {
  const normalized = value
    .replace(/[^\d,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const parsed = Number(normalized);
  return Math.round((Number.isFinite(parsed) ? parsed : 0) * 100);
}

export function centsToPriceText(cents: number): string {
  return (Math.max(0, Math.round(cents)) / 100).toFixed(2).replace(".", ",");
}

export async function saveProgram(
  id: string | null,
  input: ProgramInput,
  position = 1,
): Promise<void> {
  const paymentMethod: ProgramPaymentMethod =
    input.payment_method === "hotmart" ? "hotmart" : "mercadopago";
  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    description: input.description,
    full_description: input.full_description,
    professor: input.professor.trim(),
    price_cents: Math.max(0, Math.round(input.price_cents)),
    curriculum: input.curriculum,
    cover_url: input.cover_url || null,
    published: input.published,
    modality: input.modality,
    payment_method: paymentMethod,
    hotmart_checkout_url: input.hotmart_checkout_url?.trim() || null,
  };
  if (id) {
    const { error } = await db.from("tracks").update(payload).eq("id", id);
    if (error) throw saveProgramError(error);
    return;
  }
  const { error } = await db.from("tracks").insert({ ...payload, position });
  if (error) throw saveProgramError(error);
}

function saveProgramError(error: { message: string }): Error {
  if (/payment_method|hotmart_checkout_url|schema cache/i.test(error.message)) {
    return new Error(
      "As colunas de pagamento da Hotmart ainda não existem no banco. Execute o script sql/programas-pagamento-hotmart.sql no SQL Editor do Supabase.",
    );
  }
  return new Error(error.message || "Erro ao salvar programa.");
}

export async function deleteProgram(id: string): Promise<void> {
  const { error } = await db.from("tracks").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchPurchasedTrackIds(userId: string): Promise<string[]> {
  if (!userId) return [];
  const { data, error } = await db
    .from(COURSE_PURCHASES_TABLE)
    .select("track_id")
    .eq("user_id", userId);
  if (error) return [];
  return (Array.isArray(data) ? data : [])
    .map((row) => String((row as Record<string, unknown>)["track_id"] ?? ""))
    .filter(Boolean);
}

// No modo demo o usuário logado é admin; nas telas de Programa ele deve se
// comportar como aluno para que o fluxo de compra possa ser demonstrado.
export function programAdminBypass(isAdmin: boolean): boolean {
  if (!isAdmin) return false;
  return import.meta.env.MODE !== "demo";
}

export function hasProgramAccess(input: {
  isAdmin: boolean;
  purchasedTrackIds: Iterable<string>;
  trackId: string | null | undefined;
}): boolean {
  if (input.isAdmin) return true;
  if (!input.trackId) return false;
  for (const id of input.purchasedTrackIds) {
    if (id === input.trackId) return true;
  }
  return false;
}
