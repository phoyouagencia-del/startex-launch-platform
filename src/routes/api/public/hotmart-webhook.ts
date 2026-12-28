import { createFileRoute } from "@tanstack/react-router";
import {
  HOTMART_PROVIDER,
  hotmartStatusForEvent,
  matchesHotmartTrack,
  parseHotmartWebhookPayload,
} from "@/lib/hotmart";

type WriteResult = { error: { message: string } | null };

type WebhookDb = {
  from(table: string): {
    upsert(
      row: Record<string, unknown>,
      options?: { onConflict?: string },
    ): PromiseLike<WriteResult>;
    update(row: Record<string, unknown>): {
      eq(
        column: string,
        value: unknown,
      ): {
        eq(
          column: string,
          value: unknown,
        ): {
          eq(column: string, value: unknown): PromiseLike<WriteResult>;
        };
      };
    };
    delete(): {
      eq(
        column: string,
        value: unknown,
      ): {
        eq(column: string, value: unknown): PromiseLike<WriteResult>;
      };
    };
  };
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

          const { data: trackRows, error: tracksError } = await supabaseAdmin
            .from("tracks")
            .select("*");
          if (tracksError) {
            console.error("[hotmart] tracks lookup", tracksError.message);
            return Response.json({ error: "tracks lookup failed" }, { status: 500 });
          }
          const candidates = (trackRows ?? []) as unknown as {
            id: string;
            payment_method?: string | null;
            hotmart_checkout_url?: string | null;
          }[];
          const track = candidates
            .filter(
              (row) =>
                row.payment_method === "hotmart" ||
                Boolean(row.hotmart_checkout_url && row.hotmart_checkout_url.trim()),
            )
            .find((row) => matchesHotmartTrack(row, parsed));

          if (!track) {
            console.warn(
              "[hotmart] programa não encontrado para o evento",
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
            const { error } = await db.from("hotmart_pending_access").upsert(
              {
                email: parsed.email,
                track_id: track.id,
                status: targetStatus,
                provider_payment_intent_id: parsed.transaction || null,
                amount_cents: parsed.amountCents,
              },
              { onConflict: "email,track_id" },
            );
            if (error) {
              console.error("[hotmart] hotmart_pending_access", error.message);
              return Response.json({ error: "pending save failed" }, { status: 500 });
            }
            return Response.json({
              received: true,
              status: targetStatus,
              pendingRegistration: true,
            });
          }

          if (targetStatus === "paid") {
            const row: Record<string, unknown> = {
              user_id: userId,
              track_id: track.id,
              status: "paid",
              provider: HOTMART_PROVIDER,
              provider_payment_intent_id: parsed.transaction || null,
              amount_cents: parsed.amountCents,
              buyer_email: parsed.email,
            };
            let { error } = await db
              .from("course_purchases")
              .upsert(row, { onConflict: "user_id,track_id" });
            if (error && /buyer_email|schema cache/i.test(error.message)) {
              const fallbackRow = { ...row };
              delete fallbackRow["buyer_email"];
              ({ error } = await db
                .from("course_purchases")
                .upsert(fallbackRow, { onConflict: "user_id,track_id" }));
            }
            if (error) {
              console.error("[hotmart] course_purchases upsert", error.message);
              return Response.json({ error: "purchase save failed" }, { status: 500 });
            }
          } else {
            const { error } = await db
              .from("course_purchases")
              .update({ status: targetStatus })
              .eq("user_id", userId)
              .eq("track_id", track.id)
              .eq("provider", HOTMART_PROVIDER);
            if (error) {
              console.error("[hotmart] course_purchases revoke", error.message);
              return Response.json({ error: "revoke failed" }, { status: 500 });
            }
          }

          const { error: cleanupError } = await db
            .from("hotmart_pending_access")
            .delete()
            .eq("email", parsed.email)
            .eq("track_id", track.id);
          if (cleanupError) console.warn("[hotmart] pending cleanup", cleanupError.message);

          return Response.json({ received: true, status: targetStatus });
        } catch (error) {
          console.error("[hotmart] webhook failed", error);
          return Response.json({ error: "webhook failed" }, { status: 500 });
        }
      },
    },
  },
});
