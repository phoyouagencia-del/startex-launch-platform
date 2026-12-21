import { describe, expect, it } from "vitest";
import { isValidBannerVideoFile, isValidBannerVideoResolution } from "@/lib/banners";

describe("banner video limits", () => {
  it("accepts 4K and rejects above 4K", () => {
    expect(isValidBannerVideoResolution(3840, 2160)).toBeNull();
    expect(isValidBannerVideoResolution(2160, 3840)).toBeNull();
    expect(isValidBannerVideoResolution(4096, 2160)).not.toBeNull();
  });
  it("rejects non-video files", () => {
    expect(isValidBannerVideoFile({ type: "image/png", size: 10 })).not.toBeNull();
    expect(isValidBannerVideoFile({ type: "video/mp4", size: 10 })).toBeNull();
  });
});
