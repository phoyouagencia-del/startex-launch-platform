import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/app/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { resolveStorageUrl } from "@/lib/storage";
import { formatBRL } from "@/lib/format";
import { useMember } from "@/hooks/use-member";
import {
  fetchMyServiceOrders,
  paidServiceIds,
  serviceOrderStatusLabel,
  serviceOrdersQueryKey,
  type Service,
} from "@/lib/services";
import { getPaymentAdapter, isDemoMode } from "@/lib/payments";
import {
  buildHotmartItemCheckoutUrl,
  isValidHotmartCheckoutUrl,
  programPaymentMethod,
} from "@/lib/hotmart";

export const Route = createFileRoute("/_authenticated/servicos")({
  validateSearch: (search: Record<string, unknown>): { servico?: "ok" } =>
    search["servico"] === "ok" ? { servico: "ok" } : {},
  head: () => ({
    meta: [
      { title: "Serviços — 4MEI" },
      {
        name: "description",
        content: "Mentorias, marketing e criação de sites para acelerar o seu negócio.",
      },
      { property: "og:title", content: "Serviços — 4MEI" },
      {
        property: "og:description",
        content: "Mentorias, marketing e criação de sites para acelerar o seu negócio.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ServicosPage,
});

function useServices() {
  return useQuery({
    queryKey: ["services", "active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return Promise.all(
        ((data ?? []) as Service[]).map(async (s) => ({
          ...s,
          image_url: await resolveStorageUrl(s.image_url),
        })),
      );
    },
  });
}

function ServicosPage() {
  const { servico } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const member = useMember();
  const services = useServices();
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const userId = member.data?.userId ?? "";

  const ordersQ = useQuery({
    queryKey: serviceOrdersQueryKey(userId),
    enabled: !!userId,
    queryFn: () => fetchMyServiceOrders(userId),
  });

  const orders = useMemo(() => ordersQ.data ?? [], [ordersQ.data]);
  const paidIds = useMemo(() => paidServiceIds(orders), [orders]);
  const paidIdsRef = useRef(paidIds);

  useEffect(() => {
    paidIdsRef.current = paidIds;
  }, [paidIds]);

  const serviceTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of services.data ?? []) map.set(item.id, item.title);
    return map;
  }, [services.data]);

  useEffect(() => {
    if (servico !== "ok" || !userId) return;
    const baselineCount = paidIdsRef.current.size;
    let attempts = 0;
    let finished = false;

    const stop = () => {
      finished = true;
      window.clearInterval(interval);
    };

    const refresh = async () => {
      if (finished) return;
      attempts += 1;
      try {
        const fresh = await queryClient.fetchQuery({
          queryKey: serviceOrdersQueryKey(userId),
          queryFn: () => fetchMyServiceOrders(userId),
          staleTime: 0,
        });
        if (finished) return;
        if (paidServiceIds(fresh).size > baselineCount) {
          toast.success("Pagamento confirmado! Contratação registrada em Minhas contratações.");
          stop();
          void navigate({ search: {}, replace: true });
          return;
        }
      } catch {
        void 0;
      }
      if (attempts >= 15 && !finished) {
        toast.info(
          "Pagamento recebido. Se a contratação ainda não aparecer, aguarde alguns instantes e clique em Verificar.",
        );
        stop();
        void navigate({ search: {}, replace: true });
      }
    };

    const interval = window.setInterval(() => void refresh(), 2000);
    void refresh();

    return () => {
      finished = true;
      window.clearInterval(interval);
    };
  }, [servico, userId, queryClient, navigate]);

  async function buy(service: Service) {
    if (!userId) {
      toast.error("Entre na sua conta para contratar.");
      return;
    }
    setBuyingId(service.id);
    try {
      if (programPaymentMethod(service) === "hotmart") {
        const link = service.hotmart_checkout_url ?? "";
        if (!isValidHotmartCheckoutUrl(link)) {
          toast.error(
            "O link de pagamento da Hotmart deste serviço ainda não foi configurado. Avise a equipe 4MEI.",
          );
          return;
        }
        if (isDemoMode()) {
          await supabase.functions.invoke("mercadopago-checkout", {
            body: {
              kind: "service",
              serviceId: service.id,
              successUrl: `${window.location.origin}/servicos?servico=ok`,
              cancelUrl: `${window.location.origin}/servicos`,
            },
          });
          await navigate({ to: "/servicos", search: { servico: "ok" } });
          return;
        }
        window.location.href = buildHotmartItemCheckoutUrl({
          checkoutUrl: link,
          kind: "service",
          id: service.id,
          buyerEmail: member.data?.email,
          buyerName: member.data?.nome,
        });
        return;
      }

      const adapter = getPaymentAdapter();
      const res = await adapter.createCheckout({
        kind: "service",
        serviceId: service.id,
        successUrl: `${window.location.origin}/servicos?servico=ok`,
        cancelUrl: `${window.location.origin}/servicos`,
      });
      if ("unavailable" in res) {
        toast.error(res.message);
      } else {
        window.location.href = res.url;
      }
    } catch {
      toast.error("Não foi possível iniciar o pagamento. Tente novamente.");
    } finally {
      setBuyingId(null);
    }
  }

  async function checkServicePayment(service: Service) {
    if (!userId) return;
    setCheckingId(service.id);
    try {
      const fresh = await queryClient.fetchQuery({
        queryKey: serviceOrdersQueryKey(userId),
        queryFn: () => fetchMyServiceOrders(userId),
        staleTime: 0,
      });
      if (paidServiceIds(fresh).has(service.id)) {
        toast.success("Pagamento confirmado! Serviço contratado.");
      } else {
        toast.info(
          "A confirmação ainda não chegou. Aguarde alguns instantes e confira se o e-mail usado no pagamento é o mesmo da sua conta 4MEI.",
        );
      }
    } catch {
      toast.error("Não foi possível verificar agora. Tente novamente em instantes.");
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <PageContainer>
      <h1 className="text-3xl font-bold sm:text-4xl">Serviços</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        Mentorias, marketing e criação de sites para acelerar o seu negócio. Escolha um serviço e
        pague com segurança pelo Mercado Pago ou pela Hotmart, conforme indicado no card.
      </p>

      {services.isLoading && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      )}
      {services.isError && (
        <div className="mt-8 rounded-xl border border-destructive/40 bg-card p-5 text-sm">
          Não foi possível carregar os serviços.{" "}
          {String(services.error?.message ?? "").includes("services")
            ? "A tabela de serviços ainda não foi criada no banco (solicite no Lovable)."
            : "Tente novamente."}
        </div>
      )}

      {services.data && services.data.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <Briefcase className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-display text-lg font-semibold">Nenhum serviço disponível</p>
          <p className="mt-1 text-muted-foreground">Novos serviços serão publicados em breve.</p>
        </div>
      )}

      {services.data && services.data.length > 0 && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.data.map((service) => {
            const isHotmart = programPaymentMethod(service) === "hotmart";
            const alreadyPaid = paidIds.has(service.id);
            return (
              <article
                key={service.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card"
              >
                <div className="aspect-[4/3] bg-surface-raised">
                  {service.image_url ? (
                    <img
                      src={service.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <Briefcase className="size-10" />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isHotmart ? "secondary" : "outline"}>
                      {isHotmart ? "Hotmart" : "Mercado Pago"}
                    </Badge>
                    {alreadyPaid && (
                      <Badge variant="default" className="gap-1">
                        <CheckCircle2 className="size-3" /> Contratado
                      </Badge>
                    )}
                  </div>
                  <h3 className="mt-2 font-semibold leading-snug">{service.title}</h3>
                  {service.description && (
                    <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">
                      {service.description}
                    </p>
                  )}
                  <div className="mt-auto pt-4">
                    <span className="text-lg font-bold">{formatBRL(service.price_cents)}</span>
                    <Button
                      className="mt-3 w-full"
                      variant="hero"
                      onClick={() => void buy(service)}
                      disabled={buyingId !== null}
                    >
                      {buyingId === service.id ? (
                        <>
                          <Loader2 className="size-4 animate-spin" /> Iniciando...
                        </>
                      ) : isHotmart ? (
                        <>
                          <ExternalLink className="size-4" /> Contratar na Hotmart
                        </>
                      ) : (
                        "Contratar com Mercado Pago"
                      )}
                    </Button>
                    {isHotmart && !alreadyPaid && (
                      <>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                          Checkout pela Hotmart. Use o mesmo e-mail da sua conta 4MEI para registro
                          automático.
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2 w-full"
                          onClick={() => void checkServicePayment(service)}
                          disabled={buyingId !== null || checkingId !== null}
                        >
                          {checkingId === service.id
                            ? "Verificando..."
                            : "Já paguei? Verificar acesso"}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {orders.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold">Minhas contratações</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Histórico de pagamentos de serviços feitos pelo Mercado Pago ou pela Hotmart.
          </p>
          <div className="mt-4 space-y-3">
            {orders.map((order) => {
              const paid = order.status === "paid";
              return (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <div>
                    <p className="font-medium">
                      {serviceTitles.get(order.service_id) ?? "Serviço"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(order.created_at).toLocaleDateString("pt-BR")} ·{" "}
                      {order.provider === "hotmart" ? "Hotmart" : "Mercado Pago"}
                      {order.amount_cents > 0 ? ` · ${formatBRL(order.amount_cents)}` : ""}
                    </p>
                  </div>
                  <Badge variant={paid ? "default" : "secondary"}>
                    {serviceOrderStatusLabel(order.status)}
                  </Badge>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </PageContainer>
  );
}
