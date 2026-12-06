import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { bannerImageOptions } from "@/lib/banner-images";

const { resolveStorageUrl } = vi.hoisted(() => ({ resolveStorageUrl: vi.fn() }));
vi.mock("@/lib/storage", () => ({
  resolveStorageUrl,
  isExternalUrl: (value: string) => /^(\/|https?:\/\/|data:|blob:)/.test(value),
}));

describe("banner image requests", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reuses the signed URL for repeated and concurrent slide visits", async () => {
    const client = new QueryClient();
    resolveStorageUrl.mockResolvedValue("https://example.com/signed-banner");
    const options = bannerImageOptions("banners/meeting.jpg");
    const urls = await Promise.all([client.fetchQuery(options), client.fetchQuery(options)]);
    expect(urls).toEqual(["https://example.com/signed-banner", "https://example.com/signed-banner"]);
    await client.fetchQuery(options);
    expect(resolveStorageUrl).toHaveBeenCalledTimes(1);
    expect(resolveStorageUrl).toHaveBeenCalledWith("banners/meeting.jpg", "capas");
    client.clear();
  });

  it("renders direct image URLs without requesting a signed URL", async () => {
    const client = new QueryClient();
    const url = "/__l5e/assets-v1/banner/meeting.jpg";
    expect(await client.fetchQuery(bannerImageOptions(url))).toBe(url);
    expect(resolveStorageUrl).not.toHaveBeenCalled();
    client.clear();
  });

  it("requests a fresh URL after the session cache is cleared", async () => {
    const client = new QueryClient();
    resolveStorageUrl.mockResolvedValue("https://example.com/signed-banner");
    await client.fetchQuery(bannerImageOptions("banners/meeting.jpg"));
    client.clear();
    await client.fetchQuery(bannerImageOptions("banners/meeting.jpg"));
    expect(resolveStorageUrl).toHaveBeenCalledTimes(2);
    client.clear();
  });
});