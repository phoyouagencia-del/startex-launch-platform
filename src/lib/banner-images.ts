import { queryOptions } from "@tanstack/react-query";
import { isExternalUrl, resolveStorageUrl } from "@/lib/storage";

// Keep signed URLs within the session's QueryClient, which is cleared on logout.
export function bannerImageOptions(value: string | null | undefined) {
  return queryOptions({
    queryKey: ["banner-image", value],
    queryFn: async () => {
      if (!value) return null;
      const url = await resolveStorageUrl(value, "capas");
      if (!url) throw new Error("Não foi possível carregar a imagem do banner.");
      return url;
    },
    initialData: value && isExternalUrl(value) ? value : undefined,
    staleTime: 45 * 60 * 1000,
    gcTime: 45 * 60 * 1000,
    retry: 1,
  });
}
export function bannerVideoOptions(value: string) {
  return queryOptions({
    queryKey: ["banner-video", value],
    queryFn: async () => {
      const url = await resolveStorageUrl(value, "banner-videos");
      if (!url) throw new Error("Não foi possível carregar o vídeo do banner.");
      return url;
    },
    initialData: isExternalUrl(value) ? value : undefined,
    staleTime: 45 * 60 * 1000,
    gcTime: 45 * 60 * 1000,
    retry: 1,
  });
}
