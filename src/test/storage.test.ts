import { beforeEach, describe, expect, it, vi } from "vitest";
import { extractStorageLocation, isExternalUrl, resolveStorageUrl } from "@/lib/storage";

const { createSignedUrl, from, signCapasImageUrls } = vi.hoisted(() => ({
  createSignedUrl: vi.fn(),
  from: vi.fn(),
  signCapasImageUrls: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from } },
}));

vi.mock("@/lib/storage.functions", () => ({
  signCapasImageUrls,
}));

const SUPABASE_BASE = "https://c--cfc8c90d-e134-4f45-90fc-de4a9d925fc3-prod.lovable.cloud";

describe("isExternalUrl", () => {
  it("recognizes external images, data URLs and local public assets", () => {
    expect(isExternalUrl("https://images.unsplash.com/photo-123?w=800")).toBe(true);
    expect(isExternalUrl("http://localhost:3000/foto.png")).toBe(true);
    expect(isExternalUrl("data:image/png;base64,AAAA")).toBe(true);
    expect(isExternalUrl("blob:https://example.com/uuid")).toBe(true);
    expect(isExternalUrl("/images/exemplo/capa.png")).toBe(true);
    expect(isExternalUrl("/brand/logo.svg")).toBe(true);
  });

  it("treats Supabase storage URLs and bare storage paths as storage objects", () => {
    expect(
      isExternalUrl(`${SUPABASE_BASE}/storage/v1/object/public/capas/gravadas/thumbs/a.jpg`),
    ).toBe(false);
    expect(
      isExternalUrl(
        `${SUPABASE_BASE}/storage/v1/object/sign/capas/gravadas/thumbs/a.jpg?token=abc`,
      ),
    ).toBe(false);
    expect(isExternalUrl("/storage/v1/object/authenticated/capas/gravadas/thumbs/a.jpg")).toBe(
      false,
    );
    expect(isExternalUrl("capas/gravadas/thumbs/a.jpg")).toBe(false);
    expect(isExternalUrl("gravadas/thumbs/a.jpg")).toBe(false);
    expect(isExternalUrl("/gravadas/thumbs/a.jpg")).toBe(false);
  });
});

describe("extractStorageLocation", () => {
  it("extracts bucket and clean path from public, signed and authenticated URLs", () => {
    expect(
      extractStorageLocation(
        `${SUPABASE_BASE}/storage/v1/object/public/capas/gravadas/thumbs/a.jpg`,
      ),
    ).toEqual({ bucket: "capas", path: "gravadas/thumbs/a.jpg" });
    expect(
      extractStorageLocation(
        `${SUPABASE_BASE}/storage/v1/object/sign/capas/gravadas/thumbs/a.jpg?token=expired#frag`,
      ),
    ).toEqual({ bucket: "capas", path: "gravadas/thumbs/a.jpg" });
    expect(
      extractStorageLocation(
        `${SUPABASE_BASE}/storage/v1/object/authenticated/capas/gravadas/thumbs/finan%C3%A7as%202026.jpg`,
      ),
    ).toEqual({ bucket: "capas", path: "gravadas/thumbs/finanças 2026.jpg" });
  });

  it("normalizes bucket prefixes and leading slashes", () => {
    expect(extractStorageLocation("capas/gravadas/thumbs/a.jpg")).toEqual({
      bucket: "capas",
      path: "gravadas/thumbs/a.jpg",
    });
    expect(extractStorageLocation("/capas/gravadas/thumbs/a.jpg")).toEqual({
      bucket: "capas",
      path: "gravadas/thumbs/a.jpg",
    });
    expect(extractStorageLocation("  gravadas/thumbs/a.jpg  ")).toEqual({
      bucket: "capas",
      path: "gravadas/thumbs/a.jpg",
    });
    expect(extractStorageLocation("/gravadas/thumbs/a.jpg")).toEqual({
      bucket: "capas",
      path: "gravadas/thumbs/a.jpg",
    });
  });

  it("returns null for external URLs, local assets and empty values", () => {
    expect(extractStorageLocation("https://images.unsplash.com/photo-123")).toBeNull();
    expect(extractStorageLocation("/images/capa.png")).toBeNull();
    expect(extractStorageLocation("   ")).toBeNull();
  });
});

describe("resolveStorageUrl", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    from.mockReturnValue({ createSignedUrl });
  });

  it("returns external URLs directly without signing", async () => {
    const external = "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800";
    expect(await resolveStorageUrl(external, "capas")).toBe(external);
    expect(from).not.toHaveBeenCalled();
    expect(signCapasImageUrls).not.toHaveBeenCalled();
  });

  it("signs bare paths and strips capas/ prefixes", async () => {
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://signed.example/1" },
      error: null,
    });

    expect(await resolveStorageUrl("gravadas/thumbs/a.jpg", "capas")).toBe(
      "https://signed.example/1",
    );
    expect(await resolveStorageUrl("capas/gravadas/thumbs/a.jpg", "capas")).toBe(
      "https://signed.example/1",
    );

    expect(from).toHaveBeenCalledWith("capas");
    expect(createSignedUrl).toHaveBeenCalledWith("gravadas/thumbs/a.jpg", 3600);
    expect(signCapasImageUrls).not.toHaveBeenCalled();
  });

  it("re-signs stored public or expired signed storage URLs on a private bucket", async () => {
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://signed.example/fresh" },
      error: null,
    });

    const stored = `${SUPABASE_BASE}/storage/v1/object/public/capas/gravadas/thumbs/financas.jpg`;
    expect(await resolveStorageUrl(stored, "capas")).toBe("https://signed.example/fresh");
    expect(createSignedUrl).toHaveBeenCalledWith("gravadas/thumbs/financas.jpg", 3600);
  });

  it("falls back to the server function when RLS blocks client-side signing", async () => {
    createSignedUrl.mockResolvedValue({
      data: null,
      error: { message: "new row violates row-level security policy" },
    });
    signCapasImageUrls.mockResolvedValue({
      "gravadas/thumbs/a.jpg": "https://signed.example/server",
    });

    expect(await resolveStorageUrl("gravadas/thumbs/a.jpg", "capas")).toBe(
      "https://signed.example/server",
    );
    expect(signCapasImageUrls).toHaveBeenCalledWith({
      data: { bucket: "capas", paths: ["gravadas/thumbs/a.jpg"], expiresIn: 3600 },
    });
  });

  it("returns null without throwing when signing and server fallback both fail", async () => {
    createSignedUrl.mockResolvedValue({ data: null, error: { message: "denied" } });
    signCapasImageUrls.mockRejectedValue(new Error("unauthorized"));

    expect(await resolveStorageUrl("gravadas/thumbs/a.jpg", "capas")).toBeNull();
    expect(await resolveStorageUrl(null, "capas")).toBeNull();
    expect(await resolveStorageUrl("https://images.unsplash.com/x", "capas")).toBe(
      "https://images.unsplash.com/x",
    );
  });
});
