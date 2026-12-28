import { supabase } from "@/integrations/supabase/client";

const STORAGE_URL_RE =
  /\/storage\/v1\/(?:object\/(?:public|sign|authenticated)|render\/image\/(?:public|sign|authenticated))\/([^/?#]+)\/([^?#]+)/;
const CAPAS_FOLDERS = [
  "gravadas/",
  "aulas/",
  "trilhas/",
  "banners/",
  "servicos/",
  "eventos/",
  "cover/",
];

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isCapasObjectPath(value: string, bucket: string): boolean {
  if (value.startsWith(`${bucket}/`)) return true;
  return bucket === "capas" && CAPAS_FOLDERS.some((folder) => value.startsWith(folder));
}

export function isExternalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return true;
  if (STORAGE_URL_RE.test(trimmed)) return false;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return true;
  if (trimmed.startsWith("/")) {
    return !isCapasObjectPath(trimmed.replace(/^\/+/, ""), "capas");
  }
  return false;
}

export function extractStorageLocation(
  value: string,
  defaultBucket = "capas",
): { bucket: string; path: string } | null {
  const trimmed = value.trim();
  if (!trimmed || isExternalUrl(trimmed)) return null;

  const urlMatch = STORAGE_URL_RE.exec(trimmed);
  if (urlMatch) {
    const bucket = decodeSegment(urlMatch[1] ?? "") || defaultBucket;
    const path = decodeSegment(urlMatch[2] ?? "").replace(/^\/+/, "");
    return path ? { bucket, path } : null;
  }

  const clean = trimmed.split(/[?#]/)[0]!.trim().replace(/^\/+/, "");
  if (!clean) return null;

  if (clean.startsWith(`${defaultBucket}/`)) {
    const path = clean.slice(defaultBucket.length + 1).replace(/^\/+/, "");
    return path ? { bucket: defaultBucket, path } : null;
  }
  return { bucket: defaultBucket, path: clean };
}

async function resolveCapasViaServer(path: string, expiresIn: number): Promise<string | null> {
  if (import.meta.env.MODE === "demo") return null;
  try {
    const { signCapasImageUrls } = await import("@/lib/storage.functions");
    const res = await signCapasImageUrls({
      data: { bucket: "capas", paths: [path], expiresIn },
    });
    return res?.[path] ?? null;
  } catch {
    return null;
  }
}

export async function resolveStorageUrl(
  value: string | null | undefined,
  bucket = "capas",
  expiresIn = 60 * 60,
): Promise<string | null> {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (isExternalUrl(trimmed)) return trimmed;

  const location = extractStorageLocation(trimmed, bucket);
  if (!location) return null;

  const { data, error } = await supabase.storage
    .from(location.bucket)
    .createSignedUrl(location.path, expiresIn);
  if (!error && data?.signedUrl) return data.signedUrl;

  if (location.bucket === "capas") {
    return resolveCapasViaServer(location.path, expiresIn);
  }
  return null;
}
