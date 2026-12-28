import { supabase } from "@/integrations/supabase/client";

export type Banner = {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  mobile_image_url?: string | null;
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
export const BANNER_DESKTOP_RATIO_LABEL = "16:5";
export const BANNER_MOBILE_RATIO_LABEL = "4:3";
export const BANNER_MOBILE_RECOMMENDED_WIDTH = 1200;
export const BANNER_MOBILE_RECOMMENDED_HEIGHT = 900;

function gcd(a: number, b: number): number {
  let x = Math.round(a);
  let y = Math.round(b);
  while (y !== 0) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x || 1;
}

export function resolveBannerMedia(
  banner: Pick<Banner, "image_url" | "mobile_image_url" | "video_url">,
  isMobile: boolean,
): { videoUrl: string | null; imageUrl: string | null } {
  if (banner.video_url) return { videoUrl: banner.video_url, imageUrl: null };
  const imageUrl = isMobile
    ? banner.mobile_image_url || banner.image_url || null
    : banner.image_url || banner.mobile_image_url || null;
  return { videoUrl: null, imageUrl };
}

export function bannerAspectRatioLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return "—";
  const divisor = gcd(width, height);
  const rw = Math.round(width) / divisor;
  const rh = Math.round(height) / divisor;
  if (rw <= 50 && rh <= 50) return `${rw}:${rh}`;
  return `${(width / height).toFixed(2).replace(".", ",")}:1`;
}

export function evaluateBannerArtwork(
  width: number,
  height: number,
  target: {
    ratioLabel: string;
    recommendedWidth: number;
    recommendedHeight: number;
    context: "desktop" | "mobile";
  },
): { ok: boolean; ratioLabel: string; message: string } {
  const ratioLabel = bannerAspectRatioLabel(width, height);
  const targetRatio = target.recommendedWidth / target.recommendedHeight;
  const actualRatio = width / height;
  const ok = width > 0 && height > 0 && Math.abs(actualRatio - targetRatio) / targetRatio <= 0.08;

  if (ok) {
    return {
      ok,
      ratioLabel,
      message: `Proporção correta (${width} × ${height} px). A arte aparece inteira, sem cortes.`,
    };
  }

  const device = target.context === "desktop" ? "no computador" : "no celular";
  const crop =
    actualRatio > targetRatio
      ? "mais larga, então o topo e a base serão cortados"
      : "mais alta ou quadrada, então as laterais serão cortadas";

  return {
    ok,
    ratioLabel,
    message: `Sua imagem tem ${width} × ${height} px (proporção ${ratioLabel}). O ideal ${device} é ${target.ratioLabel} (${target.recommendedWidth} × ${target.recommendedHeight} px). Como ela é ${crop}.`,
  };
}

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
