import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/app/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { resolveStorageUrl } from "@/lib/storage";
import { formatBRL } from "@/lib/format";
import type { Service } from "@/lib/services";
import { getPaymentAdapter } from "@/lib/payments";

export const Route = createFileRoute("/_authenticated/servicos")({
  head: () => ({
    meta: [
      { title: "Serviços — Ousados" },
      {
        name: "description",
        content: "Mentorias, marketing e criação de sites para acelerar o seu negócio.",
      },
      { property: "og:title", content: "Serviços — Ousados" },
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
  const services = useServices();
  const [buyingId, setBuyingId] = useState<string | null>(null);

  async function buy(service: Service) {
    setBuyingId(service.id);
    try {
      const adapter = getPaymentAdapter();
      const res = await adapter.createCheckout({
        kind: "service",
        serviceId: service.id,
        successUrl: `${window.location.origin}/servicos?servico=ok`,
        cancelUrl: `${window.location.origin}/servicos`,
      });
      if ("unavailable" in res) {
        toast.info(res.message);
      } else {
        window.location.href = res.url;
      }
    } catch {
      toast.error("Não foi possível iniciar o pagamento. Tente novamente.");
    } finally {
      setBuyingId(null);
    }
  }

  return (
    <PageContainer>
      <h1 className="text-3xl font-bold sm:text-4xl">Serviços</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        Mentorias, marketing e criação de sites para acelerar o seu negócio. Escolha um serviço e
        pague com segurança pelo Mercado Pago.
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
          {services.data.map((service) => (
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
                <h3 className="font-semibold leading-snug">{service.title}</h3>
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
                    onClick={() => buy(service)}
                    disabled={buyingId !== null}
                  >
                    {buyingId === service.id ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> Iniciando...
                      </>
                    ) : (
                      "Contratar"
                    )}
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
