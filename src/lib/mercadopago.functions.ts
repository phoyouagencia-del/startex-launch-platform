import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { checkoutOrigin, sameOriginUrl, SUBSCRIPTION_REASON } from "@/lib/mercadopago-pricing";
import { SUBSCRIPTION_PLANS, subscriptionPlanPriceCents } from "@/lib/format";

const checkoutInput = z.object({
  kind: z.enum(["subscription", "product", "event", "service", "course"]),
  plan: z.enum(["clube", "aceleracao"]).default("clube"),
  productId: z.string().uuid().optional(),
  eventId: z.string().uuid().optional(),
  serviceId: z.string().uuid().optional(),
  trackId: z.string().uuid().optional(),
  successUrl: z.string().max(500).optional(),
  cancelUrl: z.string().max(500).optional(),
});

export type MercadoPagoCheckoutResult = { url: string } | { error: string };

function friendly(error: unknown): string {
  return error instanceof Error && error.name === "MercadoPagoError"
    ? error.message
    : "Não foi possível iniciar o pagamento no Mercado Pago.";
}

export const createMercadoPagoCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => checkoutInput.parse(input))
  .handler(async ({ data, context }): Promise<MercadoPagoCheckoutResult> => {
    try {
      const mp = await import("@/lib/mercadopago.server");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const settings = mp.requireUsableSettings(await mp.loadMercadoPagoSettings(supabaseAdmin));
      const origin = checkoutOrigin(getRequestHeader("origin"));

      if (data.kind === "subscription") {
        const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
        if (!email) return { error: "Sua conta não tem e-mail cadastrado." };
        const url = await mp.createSubscriptionCheckout({
          settings,
          userId: context.userId,
          email,
          priceCents: subscriptionPlanPriceCents(data.plan),
          reason: `${SUBSCRIPTION_REASON} — ${SUBSCRIPTION_PLANS[data.plan].label}`,
          backUrl: sameOriginUrl(data.successUrl, "/programas?assinatura=ok", origin),
          cancelUrl: sameOriginUrl(data.cancelUrl, "/minha-conta", origin),
        });
        return { url };
      }

      if (data.kind === "course") {
        if (!data.trackId) return { error: "Programa não informado." };
        const url = await mp.createCourseCheckout({
          admin: supabaseAdmin,
          settings,
          userId: context.userId,
          trackId: data.trackId,
          successUrl: sameOriginUrl(
            data.successUrl,
            `/programas/${data.trackId}?compra=ok`,
            origin,
          ),
          cancelUrl: sameOriginUrl(data.cancelUrl, `/programas/${data.trackId}`, origin),
        });
        return { url };
      }

      if (data.kind === "event") {
        if (!data.eventId) return { error: "Evento não informado." };
        const url = await mp.createEventCheckout({
          admin: supabaseAdmin,
          settings,
          userId: context.userId,
          eventId: data.eventId,
          successUrl: sameOriginUrl(data.successUrl, "/eventos?ingresso=ok", origin),
          cancelUrl: sameOriginUrl(data.cancelUrl, "/eventos", origin),
        });
        return { url };
      }

      if (data.kind === "service") {
        if (!data.serviceId) return { error: "Serviço não informado." };
        const url = await mp.createServiceCheckout({
          admin: supabaseAdmin,
          settings,
          userId: context.userId,
          serviceId: data.serviceId,
          successUrl: sameOriginUrl(data.successUrl, "/servicos?servico=ok", origin),
          cancelUrl: sameOriginUrl(data.cancelUrl, "/servicos", origin),
        });
        return { url };
      }

      if (!data.productId) return { error: "Produto não informado." };
      const url = await mp.createProductCheckout({
        admin: supabaseAdmin,
        settings,
        userId: context.userId,
        productId: data.productId,
        successUrl: sameOriginUrl(data.successUrl, "/meus-produtos?comprado=1", origin),
        cancelUrl: sameOriginUrl(data.cancelUrl, "/loja", origin),
      });
      return { url };
    } catch (error) {
      console.error("[mercadopago] checkout", error);
      return { error: friendly(error) };
    }
  });

const syncInput = z.object({
  kind: z.enum(["product", "subscription", "all"]).default("all"),
  productId: z.string().uuid().optional(),
});

export type MercadoPagoSyncResult = {
  ok: boolean;
  products: number;
  subscription: boolean;
  planId?: string | null;
  error?: string;
};

/** Valida as credenciais e mantém o plano da assinatura com o preço atual (somente admin). */
export const syncMercadoPago = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => syncInput.parse(input ?? {}))
  .handler(async ({ data, context }): Promise<MercadoPagoSyncResult> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true)
      return {
        ok: false,
        products: 0,
        subscription: false,
        error: "Acesso restrito a administradores.",
      };
    try {
      const mp = await import("@/lib/mercadopago.server");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const settings = mp.requireUsableSettings(await mp.loadMercadoPagoSettings(supabaseAdmin));
      await mp.verifyCredentials(settings);
      if (data.kind === "product") {
        // Preferências de produto são criadas no momento da compra, com o preço atual.
        return { ok: true, products: 1, subscription: false };
      }
      const origin = checkoutOrigin(getRequestHeader("origin"));
      const planId = await mp.syncSubscriptionPlan(supabaseAdmin, settings, origin);
      let products = 0;
      if (data.kind === "all") {
        const { count } = await supabaseAdmin
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("active", true);
        products = count ?? 0;
      }
      return { ok: true, products, subscription: true, planId };
    } catch (error) {
      console.error("[mercadopago] sync", error);
      return { ok: false, products: 0, subscription: false, error: friendly(error) };
    }
  });
