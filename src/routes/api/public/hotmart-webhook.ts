import { createFileRoute } from "@tanstack/react-router";
import {
  HOTMART_PROVIDER,
  buildHotmartPendingRow,
  hotmartStatusForEvent,
  hotmartTargetColumn,
  parseHotmartWebhookPayload,
  resolveHotmartTarget,
  type HotmartCatalogItem,
  type HotmartPurchaseStatus,
  type HotmartTarget,
} from "@/lib/hotmart";

type DbResult = { data?: unknown; error: { message: string } | null };

type FilterChain = PromiseLike<DbResult> & {
  eq(column: string, value: unknown): FilterChain;
  maybeSingle(): PromiseLike<DbResult>;
};

type TableOps = {
  select(columns?: string): FilterChain;
  insert(row: Record<string, unknown>): PromiseLike<DbResult>;
  upsert(row: Record<string, unknown>, options?: { onConflict?: string }): PromiseLike<DbResult>;
  update(row: Record<string, unknown>): FilterChain;
  delete(): FilterChain;
};

type WebhookDb = {
  from(table: string): TableOps;
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function loosePayloadToken(body: unknown): string {
  if (typeof body !== "object" || body === null) return "";
  const root = body as Record<string, unknown>;
  const data =
    typeof root["data"] === "object" && root["data"] !== null
      ? (root["data"] as Record<string, unknown>)
      : null;
  const purchaseFromData =
    data && typeof data["purchase"] === "object" && data["purchase"] !== null
      ? (data["purchase"] as Record<string, unknown>)
      : null;
  const purchaseFromRoot =
    typeof root["purchase"] === "object" && root["purchase"] !== null
      ? (root["purchase"] as Record<string, unknown>)
      : null;
  const token = purchaseFromData?.["hottok"] ?? purchaseFromRoot?.["hottok"];
  return typeof token === "string" ? token.trim() : "";
}

async function findUserIdByEmail(db: WebhookDb, email: string): Promise<string> {
  try {
    const { data, error } = await db.rpc("find_user_id_by_email", { _email: email });
    if (!error && typeof data === "string" && data) return data;
  } catch {
    void 0;
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const normalized = email.trim().toLowerCase();
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id, email")
    .ilike("email", normalized);
  if (error || !data) return "";
  for (const row of data) {
    if (row.email && row.email.toLowerCase() === normalized) return row.id;
  }
  return "";
}

async function fetchCatalogItems(
  table: "tracks" | "products" | "services",
): Promise<HotmartCatalogItem[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from(table).select("*");
  if (error) {
    console.warn(`[hotmart] ${table} lookup`, error.message);
    return [];
  }
  return ((data ?? []) as unknown as { id?: unknown }[])
    .filter((row) => typeof row.id === "string" && row.id.length > 0)
    .map((row) => row as HotmartCatalogItem);
}

async function savePendingAccess(
  db: WebhookDb,
  target: HotmartTarget,
  parsed: { email: string; transaction: string; amountCents: number },
  status: HotmartPurchaseStatus,
): Promise<{ message: string } | null> {
  const row = buildHotmartPendingRow(target, {
    email: parsed.email,
    status,
    transaction: parsed.transaction,
    amountCents: parsed.amountCents,
  });
  const { data: existing, error: lookupError } = await db
    .from("hotmart_pending_access")
    .select("id")
    .eq("email", parsed.email)
    .eq(hotmartTargetColumn(target.kind), target.id)
    .maybeSingle();
  if (lookupError) return lookupError;

  const existingId = (existing as { id?: string } | null | undefined)?.id;
  const result = existingId
    ? await db.from("hotmart_pending_access").update(row).eq("id", existingId)
    : await db.from("hotmart_pending_access").insert(row);
  return result.error;
}

async function clearPendingAccess(
  db: WebhookDb,
  target: HotmartTarget,
  email: string,
): Promise<void> {
  const { error } = await db
    .from("hotmart_pending_access")
    .delete()
    .eq("email", email)
    .eq(hotmartTargetColumn(target.kind), target.id);
  if (error) console.warn("[hotmart] pending cleanup", error.message);
}

async function saveCoursePurchase(
  db: WebhookDb,
  target: HotmartTarget,
  userId: string,
  parsed: { email: string; transaction: string; amountCents: number },
  targetStatus: HotmartPurchaseStatus,
): Promise<string | null> {
  if (targetStatus !== "paid") {
    const { error } = await db
      .from("course_purchases")
      .update({ status: targetStatus })
      .eq("user_id", userId)
      .eq("track_id", target.id)
      .eq("provider", HOTMART_PROVIDER);
    return error ? error.message : null;
  }

  const { data: existingRows } = await db
    .from("course_purchases")
    .select("id, provider, status")
    .eq("user_id", userId)
    .eq("track_id", target.id);
  const alreadyPaidOutsideHotmart =
    Array.isArray(existingRows) &&
    existingRows.some(
      (r) =>
        (r as { provider?: string | null; status?: string | null }).status === "paid" &&
        (r as { provider?: string | null }).provider !== HOTMART_PROVIDER,
    );
  if (alreadyPaidOutsideHotmart) return null;

  const row: Record<string, unknown> = {
    user_id: userId,
    track_id: target.id,
    status: "paid",
    provider: HOTMART_PROVIDER,
    provider_payment_intent_id: parsed.transaction || null,
    amount_cents: parsed.amountCents,
    buyer_email: parsed.email,
  };
  let { error } = await db.from("course_purchases").upsert(row, { onConflict: "user_id,track_id" });
  if (error && /buyer_email|schema cache/i.test(error.message)) {
    const fallbackRow = { ...row };
    delete fallbackRow["buyer_email"];
    ({ error } = await db
      .from("course_purchases")
      .upsert(fallbackRow, { onConflict: "user_id,track_id" }));
  }
  return error ? error.message : null;
}

async function saveItemOrder(
  db: WebhookDb,
  table: "orders" | "service_orders",
  itemColumn: "product_id" | "service_id",
  itemId: string,
  userId: string,
  parsed: { email: string; transaction: string; amountCents: number },
  targetStatus: HotmartPurchaseStatus,
): Promise<string | null> {
  if (targetStatus !== "paid") {
    const { error } = await db
      .from(table)
      .update({ status: targetStatus })
      .eq("user_id", userId)
      .eq(itemColumn, itemId)
      .eq("provider", HOTMART_PROVIDER);
    return error ? error.message : null;
  }

  const { data, error: lookupError } = await db
    .from(table)
    .select("id, provider, status")
    .eq("user_id", userId)
    .eq(itemColumn, itemId);
  if (lookupError) return lookupError.message;

  const rows = Array.isArray(data)
    ? (data as { id: string; provider?: string | null; status?: string | null }[])
    : [];
  const reusable =
    rows.find((r) => r.provider === HOTMART_PROVIDER) ??
    rows.find((r) => r.status === "pending") ??
    null;

  const baseRow: Record<string, unknown> = {
    status: "paid",
    provider: HOTMART_PROVIDER,
    provider_payment_intent_id: parsed.transaction || null,
    amount_cents: parsed.amountCents,
  };
  const withEmail: Record<string, unknown> = {
    ...baseRow,
    buyer_email: parsed.email,
  };
  const withoutEmail = baseRow;
  const fullInsert: Record<string, unknown> = {
    user_id: userId,
    ...withEmail,
    [itemColumn]: itemId,
  };

  const run = async (includeEmail: boolean) => {
    if (reusable) {
      const updateRow = includeEmail ? withEmail : withoutEmail;
      return db.from(table).update(updateRow).eq("id", reusable.id);
    }
    const insertRow = includeEmail
      ? fullInsert
      : { ...withoutEmail, user_id: userId, [itemColumn]: itemId };
    return db.from(table).insert(insertRow);
  };

  let result = await run(true);
  if (result.error && /buyer_email|schema cache/i.test(result.error.message)) {
    result = await run(false);
  }
  return result.error ? result.error.message : null;
}

export const Route = createFileRoute("/api/public/hotmart-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const raw = await request.text();
          let body: unknown = {};
          try {
            body = raw ? JSON.parse(raw) : {};
          } catch {
            body = {};
          }

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const db = supabaseAdmin as unknown as WebhookDb;

          const { data: settings, error: settingsError } = await supabaseAdmin
            .from("payment_settings")
            .select("webhook_secret, enabled")
            .eq("provider", HOTMART_PROVIDER)
            .maybeSingle();
          if (settingsError) {
            console.error("[hotmart] settings", settingsError.message);
            return Response.json({ error: "settings unavailable" }, { status: 500 });
          }
          const settingsRow = settings as Record<string, unknown> | null;
          const dbToken =
            settingsRow && typeof settingsRow["webhook_secret"] === "string"
              ? (settingsRow["webhook_secret"] as string).trim()
              : "";
          const envToken = (process.env["HOTMART_HOTTOK"] ?? "").trim();
          const expectedToken = envToken || dbToken;
          if (!expectedToken) {
            return Response.json(
              { error: "hotmart webhook token not configured" },
              { status: 503 },
            );
          }

          const headerToken = (request.headers.get("x-hotmart-hottok") ?? "").trim();
          const receivedToken = headerToken || loosePayloadToken(body);
          if (!receivedToken || !timingSafeEqual(receivedToken, expectedToken)) {
            return Response.json({ error: "invalid token" }, { status: 401 });
          }

          const parsed = parseHotmartWebhookPayload(body);
          if (!parsed) return Response.json({ received: true });

          const targetStatus = hotmartStatusForEvent(parsed.event);
          if (!targetStatus) {
            return Response.json({ received: true, ignored: true, event: parsed.event });
          }

          const [tracks, products, services] = await Promise.all([
            fetchCatalogItems("tracks"),
            fetchCatalogItems("products"),
            fetchCatalogItems("services"),
          ]);

          const target = resolveHotmartTarget(parsed, { tracks, products, services });
          if (!target) {
            console.warn(
              "[hotmart] item não encontrado para o evento",
              parsed.event,
              parsed.offerCode,
              parsed.transaction,
            );
            return Response.json({ received: true, matched: false });
          }

          if (!parsed.email) {
            console.warn(
              "[hotmart] evento sem e-mail do comprador",
              parsed.event,
              parsed.transaction,
            );
            return Response.json({ received: true, matched: true, buyerFound: false });
          }

          const userId = await findUserIdByEmail(db, parsed.email);

          if (!userId) {
            const pendingError = await savePendingAccess(db, target, parsed, targetStatus);
            if (pendingError) {
              console.error("[hotmart] hotmart_pending_access", pendingError.message);
              return Response.json({ error: "pending save failed" }, { status: 500 });
            }
            return Response.json({
              received: true,
              status: targetStatus,
              target: target.kind,
              pendingRegistration: true,
            });
          }

          if (target.kind === "track") {
            const purchaseError = await saveCoursePurchase(
              db,
              target,
              userId,
              parsed,
              targetStatus,
            );
            if (purchaseError) {
              console.error("[hotmart] course_purchases", purchaseError);
              return Response.json({ error: "purchase save failed" }, { status: 500 });
            }
          } else {
            const table = target.kind === "product" ? "orders" : "service_orders";
            const itemColumn = target.kind === "product" ? "product_id" : "service_id";
            const orderError = await saveItemOrder(
              db,
              table,
              itemColumn,
              target.id,
              userId,
              parsed,
              targetStatus,
            );
            if (orderError) {
              console.error(`[hotmart] ${table}`, orderError);
              return Response.json({ error: "order save failed" }, { status: 500 });
            }
          }

          await clearPendingAccess(db, target, parsed.email);
          return Response.json({ received: true, status: targetStatus, target: target.kind });
        } catch (error) {
          console.error("[hotmart] webhook failed", error);
          return Response.json({ error: "webhook failed" }, { status: 500 });
        }
      },
    },
  },
});
