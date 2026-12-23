import { supabase } from "@/integrations/supabase/client";

export type Banner = {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  video_url: string | null;
  link_url: string | null;
  active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
};

export const bannersKey = ["banners", "active"] as const;
export const adminBannersKey = ["admin", "banners"] as const;

export const BANNER_IMAGE_BUCKET = "capas";
export const BANNER_IMAGE_TYPES = ["image/jpeg", "image/png"];
export const MAX_BANNER_IMAGE_BYTES = 10 * 1024 * 1024;
export const BANNER_RECOMMENDED_WIDTH = 1920;
export const BANNER_RECOMMENDED_HEIGHT = 600;

export function isValidBannerImage(file: File): string | null {
  if (!BANNER_IMAGE_TYPES.includes(file.type)) {
    return "Formato inválido. Envie uma imagem JPG ou PNG.";
  }
  if (file.size > MAX_BANNER_IMAGE_BYTES) {
    return "A imagem deve ter no máximo 10 MB.";
  }
  return null;
}

export function bannerImageObjectPath(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const safeExt = ext && /^jpe?g$/.test(ext) ? ext : "jpg";
  const base = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `banners/${Date.now()}-${base || "banner"}.${safeExt}`;
}

export async function uploadBannerImage(file: File): Promise<string> {
  const path = bannerImageObjectPath(file);
  const { data, error } = await supabase.storage
    .from(BANNER_IMAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
  if (error || !data) throw error ?? new Error("Falha no envio da imagem.");
  return data.path;
}

export const BANNER_VIDEO_BUCKET = "banner-videos";
export const BANNER_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const MAX_BANNER_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;
export const MAX_BANNER_VIDEO_WIDTH = 3840;
export const MAX_BANNER_VIDEO_HEIGHT = 2160;

export function isValidBannerVideoFile(file: Pick<File, "type" | "size">): string | null {
  if (!BANNER_VIDEO_TYPES.includes(file.type)) {
    return "Formato inválido. Envie um vídeo MP4, WebM ou MOV.";
  }
  if (file.size > MAX_BANNER_VIDEO_BYTES) return "O vídeo deve ter no máximo 2 GB.";
  return null;
}

// Accept up to 4K in either orientation.
export function isValidBannerVideoResolution(width: number, height: number): string | null {
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  if (long > MAX_BANNER_VIDEO_WIDTH || short > MAX_BANNER_VIDEO_HEIGHT) {
    return "A resolução máxima do vídeo é 4K (3840 × 2160).";
  }
  return null;
}

export async function uploadBannerVideo(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const safeExt = ext && /^(mp4|webm|mov)$/.test(ext) ? ext : "mp4";
  const unique =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  const path = `banners/${Date.now()}-${unique}.${safeExt}`;
  const { data, error } = await supabase.storage
    .from(BANNER_VIDEO_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type, cacheControl: "3600" });
  if (error || !data) throw error ?? new Error("Falha no envio do vídeo.");
  return data.path;
}

export async function fetchBanners(): Promise<Banner[]> {
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Banner[];
}

export async function fetchAdminBanners(): Promise<Banner[]> {
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Banner[];
}
