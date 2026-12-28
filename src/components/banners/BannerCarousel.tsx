import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image as ImageIcon } from "lucide-react";
import { bannerImageOptions, bannerVideoOptions } from "@/lib/banner-images";
import { resolveBannerMedia, type Banner } from "@/lib/banners";

export function BannerImage({
  value,
  alt,
  className,
  priority = false,
  onLoad,
}: {
  value: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  onLoad?: () => void;
}) {
  const { data: src } = useQuery(bannerImageOptions(value));

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
        <ImageIcon className="size-8" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      onLoad={onLoad}
    />
  );
}

export function BannerVideo({
  value,
  className,
  onLoad,
}: {
  value: string;
  className?: string;
  onLoad?: () => void;
}) {
  const { data: src } = useQuery(bannerVideoOptions(value));
  if (!src) {
    return <div className="h-full w-full animate-pulse bg-surface-raised" />;
  }
  return (
    <video
      src={src}
      className={className}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      onLoadedData={onLoad}
    />
  );
}

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [loadedImage, setLoadedImage] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 767px)").matches : false,
  );
  const queryClient = useQueryClient();
  const count = banners.length;
  const banner = banners[index] ?? banners[0];
  const nextBanner = count > 1 ? banners[(index + 1) % count] : undefined;
  const currentMedia = banner
    ? resolveBannerMedia(banner, isMobile)
    : { videoUrl: null, imageUrl: null };
  const nextMedia = nextBanner ? resolveBannerMedia(nextBanner, isMobile) : null;
  const nextImage = nextMedia && !nextMedia.videoUrl ? nextMedia.imageUrl : null;
  const mediaKey = currentMedia.videoUrl ?? currentMedia.imageUrl;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const handleChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    setIsMobile(mediaQuery.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!nextImage || loadedImage !== mediaKey) return;
    let active = true;
    let image: HTMLImageElement | undefined;
    void queryClient
      .fetchQuery(bannerImageOptions(nextImage))
      .then((url) => {
        if (!active || !url) return;
        image = new Image();
        image.fetchPriority = "low";
        image.decoding = "async";
        image.src = url;
      })
      .catch(() => {
        // A failed prefetch must not interrupt the currently visible banner.
      });
    return () => {
      active = false;
      image = undefined;
    };
  }, [nextImage, loadedImage, mediaKey, queryClient]);

  useEffect(() => {
    setIndex((current) => (count === 0 ? 0 : Math.min(current, count - 1)));
  }, [count]);

  useEffect(() => {
    if (count <= 1) return;
    const interval = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [count]);

  if (!banner) return null;
  const media = (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-surface-raised shadow-sm md:aspect-[16/5]">
      {currentMedia.videoUrl ? (
        <BannerVideo
          key={currentMedia.videoUrl}
          value={currentMedia.videoUrl}
          className="h-full w-full object-cover"
          onLoad={() => setLoadedImage(mediaKey)}
        />
      ) : (
        <BannerImage
          key={currentMedia.imageUrl}
          value={currentMedia.imageUrl}
          alt={banner.title || "Banner de divulgação"}
          className="h-full w-full object-cover"
          priority
          onLoad={() => setLoadedImage(mediaKey)}
        />
      )}
      {(banner.title || banner.description) && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3 sm:p-4 md:p-6">
          {banner.title && (
            <p className="font-display text-sm font-semibold text-white sm:text-base md:text-xl">
              {banner.title}
            </p>
          )}
          {banner.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-white/80 sm:text-sm">
              {banner.description}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full">
      {banner.link_url ? (
        <a
          href={banner.link_url}
          target={/^https?:\/\//i.test(banner.link_url) ? "_blank" : undefined}
          rel={/^https?:\/\//i.test(banner.link_url) ? "noreferrer noopener" : undefined}
          className="block transition-opacity hover:opacity-95"
        >
          {media}
        </a>
      ) : (
        media
      )}

      {count > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {banners.map((item, dotIndex) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(dotIndex)}
              aria-label={`Ver banner ${dotIndex + 1}`}
              aria-current={dotIndex === index}
              className={`h-1.5 rounded-full transition-all ${
                dotIndex === index ? "w-5 bg-primary" : "w-1.5 bg-border hover:bg-muted-foreground"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
