import { describe, expect, it } from "vitest";
import { bannerAspectRatioLabel, evaluateBannerArtwork, resolveBannerMedia } from "@/lib/banners";

describe("resolveBannerMedia", () => {
  it("prefers the mobile artwork on mobile and the desktop artwork on desktop", () => {
    const banner = {
      image_url: "banners/desktop.jpg",
      mobile_image_url: "banners/mobile.jpg",
      video_url: null,
    };
    expect(resolveBannerMedia(banner, true)).toEqual({
      videoUrl: null,
      imageUrl: "banners/mobile.jpg",
    });
    expect(resolveBannerMedia(banner, false)).toEqual({
      videoUrl: null,
      imageUrl: "banners/desktop.jpg",
    });
  });

  it("falls back to the available image on either device", () => {
    expect(
      resolveBannerMedia({ image_url: "pc.jpg", mobile_image_url: null, video_url: null }, true),
    ).toEqual({ videoUrl: null, imageUrl: "pc.jpg" });
    expect(
      resolveBannerMedia(
        { image_url: null, mobile_image_url: "mobile.jpg", video_url: null },
        false,
      ),
    ).toEqual({ videoUrl: null, imageUrl: "mobile.jpg" });
  });

  it("keeps video as the primary media on both devices", () => {
    const banner = {
      image_url: "pc.jpg",
      mobile_image_url: "mobile.jpg",
      video_url: "banners/clip.mp4",
    };
    expect(resolveBannerMedia(banner, true)).toEqual({
      videoUrl: "banners/clip.mp4",
      imageUrl: null,
    });
    expect(resolveBannerMedia(banner, false)).toEqual({
      videoUrl: "banners/clip.mp4",
      imageUrl: null,
    });
  });
});

describe("bannerAspectRatioLabel", () => {
  it("simplifies common dimensions to their ratio", () => {
    expect(bannerAspectRatioLabel(1920, 600)).toBe("16:5");
    expect(bannerAspectRatioLabel(1200, 900)).toBe("4:3");
    expect(bannerAspectRatioLabel(1080, 1080)).toBe("1:1");
    expect(bannerAspectRatioLabel(1080, 1920)).toBe("9:16");
  });

  it("formats non-standard ratios in decimal", () => {
    expect(bannerAspectRatioLabel(1000, 563)).toBe("1,78:1");
    expect(bannerAspectRatioLabel(0, 100)).toBe("—");
  });
});

describe("evaluateBannerArtwork", () => {
  const desktopTarget = {
    ratioLabel: "16:5",
    recommendedWidth: 1920,
    recommendedHeight: 600,
    context: "desktop" as const,
  };
  const mobileTarget = {
    ratioLabel: "4:3",
    recommendedWidth: 1200,
    recommendedHeight: 900,
    context: "mobile" as const,
  };

  it("approves artwork matching the recommended ratio even at smaller sizes", () => {
    expect(evaluateBannerArtwork(1920, 600, desktopTarget).ok).toBe(true);
    expect(evaluateBannerArtwork(1280, 400, desktopTarget).ok).toBe(true);
    expect(evaluateBannerArtwork(800, 600, mobileTarget).ok).toBe(true);
  });

  it("warns that desktop side cropping happens when uploading a tall mobile ratio on desktop", () => {
    const result = evaluateBannerArtwork(1200, 900, desktopTarget);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("as laterais serão cortadas");
    expect(result.message).toContain("16:5");
    expect(result.message).toContain("1920 × 600");
    expect(result.message).toContain("computador");
  });

  it("warns that top and bottom crop on mobile when uploading a wide banner on mobile", () => {
    const result = evaluateBannerArtwork(1920, 600, mobileTarget);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("o topo e a base serão cortados");
    expect(result.message).toContain("4:3");
    expect(result.message).toContain("1200 × 900");
    expect(result.message).toContain("celular");
  });
});
