import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_OWNER_EMAIL } from "@/lib/owner";
import { extractStorageLocation } from "@/lib/storage";

const inputSchema = z.object({
  bucket: z.literal("capas"),
  paths: z.array(z.string().trim().min(1).max(1024)).min(1).max(100),
  expiresIn: z.number().int().min(60).max(3600).default(3600),
});

type SupabaseLike = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (
        col: string,
        val: boolean,
      ) => PromiseLike<{ data: Record<string, unknown>[] | null; error: unknown }>;
    };
  };
};

function addCapasPathToSet(target: Set<string>, value: unknown): void {
  if (typeof value !== "string" || !value.trim()) return;
  const location = extractStorageLocation(value, "capas");
  if (location && location.bucket === "capas") target.add(location.path);
}

async function collectAllowedCapasPaths(client: SupabaseLike): Promise<Set<string>> {
  const allowed = new Set<string>();
  const queries: Array<
    () => PromiseLike<{ data: Record<string, unknown>[] | null; error: unknown }>
  > = [
    () => client.from("recorded_lessons").select("thumbnail_url").eq("published", true),
    () => client.from("tracks").select("cover_url").eq("published", true),
    () => client.from("lessons").select("thumbnail_url").eq("published", true),
    () => client.from("products").select("cover_url").eq("active", true),
    () => client.from("events").select("cover_url").eq("active", true),
    () => client.from("banners").select("image_url").eq("active", true),
    () => client.from("banners").select("mobile_image_url").eq("active", true),
    () => client.from("services").select("image_url").eq("active", true),
  ];

  const settled = await Promise.allSettled(queries.map((run) => run()));
  for (const result of settled) {
    if (result.status !== "fulfilled" || result.value.error || !result.value.data) continue;
    for (const row of result.value.data) {
      for (const value of Object.values(row)) addCapasPathToSet(allowed, value);
    }
  }

  return allowed;
}

export const signCapasImageUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const result: Record<string, string | null> = {};
    for (const path of data.paths) result[path] = null;

    try {
      const uniquePaths = [...new Set(data.paths)];
      const email =
        typeof context.claims?.["email"] === "string" ? context.claims["email"].toLowerCase() : "";

      let isAdmin = email === ADMIN_OWNER_EMAIL.toLowerCase();
      if (!isAdmin) {
        const { data: hasRole, error: roleError } = await context.supabase.rpc("has_role", {
          _user_id: context.userId,
          _role: "admin",
        });
        isAdmin = !roleError && hasRole === true;
      }

      let allowedPaths: string[];
      if (isAdmin) {
        allowedPaths = uniquePaths;
      } else {
        const allowedSet = await collectAllowedCapasPaths(
          context.supabase as unknown as SupabaseLike,
        );

        if (process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const adminSet = await collectAllowedCapasPaths(supabaseAdmin as unknown as SupabaseLike);
          for (const path of adminSet) allowedSet.add(path);
        }

        allowedPaths = uniquePaths.filter((path) => allowedSet.has(path));
      }

      if (!allowedPaths.length) return result;

      const { data: signedRows } = await context.supabase.storage
        .from("capas")
        .createSignedUrls(allowedPaths, data.expiresIn);

      const missing: string[] = [];
      for (const path of allowedPaths) {
        const match = signedRows?.find((row) => row.path === path && row.signedUrl);
        if (match?.signedUrl) result[path] = match.signedUrl;
        else missing.push(path);
      }

      if (missing.length && process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: adminSigned } = await supabaseAdmin.storage
          .from("capas")
          .createSignedUrls(missing, data.expiresIn);
        for (const path of missing) {
          const match = adminSigned?.find((row) => row.path === path && row.signedUrl);
          if (match?.signedUrl) result[path] = match.signedUrl;
        }
      }
    } catch {
      return result;
    }

    return result;
  });
