import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/app/AppShell";
import { createMestrraSsoRedirect } from "@/lib/sso.functions";

const MESTRRA_FALLBACK_URL = "https://mestrra.lovable.app/";

export const Route = createFileRoute("/_authenticated/mestrra")({
  head: () => ({
    meta: [
      { title: "Mestrra — Ousados" },
      { name: "description", content: "Ferramenta Mestrra integrada à plataforma Ousados." },
      { property: "og:title", content: "Mestrra — Ousados" },
      {
        property: "og:description",
        content: "Ferramenta Mestrra integrada à plataforma Ousados.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MestrraPage,
});

function MestrraPage() {
  const demo = import.meta.env.MODE === "demo";
  const [loading, setLoading] = useState(false);

  async function openMestrra() {
    if (demo) {
      window.open(MESTRRA_FALLBACK_URL, "_blank", "noopener,noreferrer");
      return;
    }
    setLoading(true);
    try {
      const result = await createMestrraSsoRedirect();
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      // Redireciona na mesma aba com token no fragmento (#token=...).
      window.location.assign(result.url);
    } catch (err) {
      console.error("[mestrra] sso", err);
      toast.error("Não foi possível abrir a Mestrra agora.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Mestrra</h1>
          <p className="mt-2 text-muted-foreground">
            Ferramenta integrada à plataforma para potencializar seus resultados.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={openMestrra} disabled={loading}>
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ExternalLink className="size-4" />
            )}
            {demo ? "Abrir Mestrra" : "Entrar com minha conta Ousados"}
          </Button>
        </div>
      </div>

      {!demo && (
        <p className="mt-3 text-xs text-muted-foreground">
          O botão acima faz login automático via SSO. Abaixo você vê o site da Mestrra.
        </p>
      )}

      <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card">
        <iframe
          src={MESTRRA_FALLBACK_URL}
          title="Mestrra"
          className="h-[calc(100vh-13rem)] min-h-[500px] w-full"
          allow="clipboard-write; microphone; camera"
          loading="lazy"
        />
      </div>
    </PageContainer>
  );
}
