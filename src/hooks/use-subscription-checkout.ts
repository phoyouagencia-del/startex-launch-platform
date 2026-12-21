import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isSubscriptionPlan, type SubscriptionPlan } from "@/lib/format";
import { getPaymentAdapter } from "@/lib/payments";

export function subscriptionCheckoutRedirect(plan: SubscriptionPlan): string {
  return `/?checkout=subscription&plan=${plan}`;
}

export function useSubscriptionCheckout() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const startCheckout = useCallback(
    async (plan: SubscriptionPlan = "clube") => {
      setLoading(true);
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          navigate({ to: "/cadastro", search: { redirect: subscriptionCheckoutRedirect(plan) } });
          return;
        }
        const adapter = getPaymentAdapter();
        const res = await adapter.createCheckout({
          kind: "subscription",
          plan,
          successUrl: `${window.location.origin}/programas?assinatura=ok`,
          cancelUrl: `${window.location.origin}/minha-conta`,
        });
        if ("unavailable" in res) {
          setMessage(res.message);
          setUnavailable(true);
        } else window.location.href = res.url;
      } catch {
        toast.error("Não foi possível iniciar o pagamento.");
      } finally {
        setLoading(false);
      }
    },
    [navigate],
  );

  return { startCheckout, loading, unavailable, setUnavailable, message };
}

export function useResumeSubscriptionCheckout() {
  const navigate = useNavigate();
  const { startCheckout } = useSubscriptionCheckout();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "subscription") return;
    const planParam = params.get("plan");
    const plan = isSubscriptionPlan(planParam) ? planParam : "clube";
    started.current = true;
    navigate({ to: "/", replace: true });
    void startCheckout(plan);
  }, [navigate, startCheckout]);
}
