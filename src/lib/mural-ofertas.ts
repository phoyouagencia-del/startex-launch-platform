import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

type QueryResult = { data: unknown; error: { message: string } | null };
type SelectQuery = {
  order(column: string, options?: { ascending?: boolean }): PromiseLike<QueryResult>;
};
type FilterQuery = PromiseLike<QueryResult> & {
  eq(column: string, value: unknown): FilterQuery;
};
type Db = {
  from(table: string): {
    select(columns?: string): SelectQuery;
    insert(row: Record<string, unknown>): PromiseLike<QueryResult>;
    update(row: Record<string, unknown>): FilterQuery;
    delete(): FilterQuery;
  };
};

// A tabela mural_ofertas ainda não está nos tipos gerados do Supabase.
const db = supabase as unknown as Db;

export const MURAL_TABLE = "mural_ofertas";
export const MURAL_IMAGE_BUCKET = "avatars";
export const MAX_MURAL_IMAGE_BYTES = 4 * 1024 * 1024;
export const MURAL_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export type MuralOffer = {
  id: string;
  user_id: string;
  nome: string;
  profissao: string;
  descricao: string;
  whatsapp: string;
  avatar_url: string | null;
  imagem_url: string | null;
  created_at: string;
};

export type MuralOfferInput = {
  nome: string;
  profissao: string;
  descricao: string;
  whatsapp: string;
  avatar_url: string | null;
  imagem_url: string | null;
};

export const offerSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(3, { message: "Informe seu nome." })
    .max(120, { message: "O nome deve ter no máximo 120 caracteres." }),
  profissao: z
    .string()
    .trim()
    .min(2, { message: "Informe sua profissão ou empresa." })
    .max(120, { message: "Use no máximo 120 caracteres." }),
  descricao: z
    .string()
    .trim()
    .min(10, { message: "Descreva melhor a sua oferta." })
    .max(2000, { message: "A descrição deve ter no máximo 2000 caracteres." }),
  whatsapp: z.string().refine((value) => [10, 11].includes(value.replace(/\D/g, "").length), {
    message: "Informe um WhatsApp com DDD.",
  }),
});

export const muralOffersKey = ["mural", "offers"] as const;

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function toOffer(value: unknown): MuralOffer {
  const row = asRecord(value);
  return {
    id: asText(row["id"]),
    user_id: asText(row["user_id"]),
    nome: asText(row["nome"]).trim() || "Membro Ousados",
    profissao: asText(row["profissao"]).trim(),
    descricao: asText(row["descricao"]),
    whatsapp: asText(row["whatsapp"]),
    avatar_url: row["avatar_url"] ? asText(row["avatar_url"]) : null,
    imagem_url: row["imagem_url"] ? asText(row["imagem_url"]) : null,
    created_at: asText(row["created_at"]),
  };
}

export function whatsappDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function whatsappLink(value: string): string | null {
  const digits = whatsappDigits(value);
  if (digits.length < 10) return null;
  return `https://wa.me/55${digits}`;
}

export function isValidMuralImage(file: File): string | null {
  if (!MURAL_IMAGE_TYPES.includes(file.type)) {
    return "Escolha uma imagem JPG, PNG, WEBP ou GIF.";
  }
  if (file.size > MAX_MURAL_IMAGE_BYTES) {
    return "A imagem deve ter no máximo 4 MB.";
  }
  return null;
}

export async function fetchMuralOffers(): Promise<MuralOffer[]> {
  const { data, error } = await db
    .from(MURAL_TABLE)
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map(toOffer);
}

export async function createMuralOffer(userId: string, input: MuralOfferInput): Promise<void> {
  const { error } = await db.from(MURAL_TABLE).insert({
    user_id: userId,
    nome: input.nome,
    profissao: input.profissao,
    descricao: input.descricao,
    whatsapp: input.whatsapp,
    avatar_url: input.avatar_url,
    imagem_url: input.imagem_url,
  });
  if (error) throw error;
}

export async function updateMuralOffer(id: string, input: MuralOfferInput): Promise<void> {
  const { error } = await db
    .from(MURAL_TABLE)
    .update({
      nome: input.nome,
      profissao: input.profissao,
      descricao: input.descricao,
      whatsapp: input.whatsapp,
      avatar_url: input.avatar_url,
      imagem_url: input.imagem_url,
    })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteMuralOffer(id: string): Promise<void> {
  const { error } = await db.from(MURAL_TABLE).delete().eq("id", id);
  if (error) throw error;
}

export async function uploadMuralImage(
  userId: string,
  file: File,
  kind: "avatar" | "oferta",
): Promise<string> {
  const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  const ext = ["jpg", "jpeg", "png", "webp", "gif"].includes(rawExt) ? rawExt : "jpg";
  const path = `${userId}/mural/${kind}-${Date.now()}.${ext}`;

  const { data, error } = await supabase.storage
    .from(MURAL_IMAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
  if (error || !data) throw error ?? new Error("Falha no envio da imagem.");

  const { data: publicData } = supabase.storage.from(MURAL_IMAGE_BUCKET).getPublicUrl(data.path);
  return publicData.publicUrl;
}
