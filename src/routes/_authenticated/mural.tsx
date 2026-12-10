import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/app/AppShell";
import { CreateMuralOfferDialog } from "@/components/mural/CreateMuralOfferDialog";
import { MuralOfferCard } from "@/components/mural/MuralOfferCard";
import { useMember } from "@/hooks/use-member";
import { useMuralOffers } from "@/hooks/use-mural-ofertas";
import { deleteMuralOffer, muralOffersKey, type MuralOffer } from "@/lib/mural-ofertas";

export const Route = createFileRoute("/_authenticated/mural")({
  head: () => ({
    meta: [
      { title: "Mural de ofertas — Ousados" },
      {
        name: "description",
        content: "Descubra e divulge serviços da comunidade Ousados no mural de ofertas.",
      },
      { property: "og:title", content: "Mural de ofertas — Ousados" },
      {
        property: "og:description",
        content: "Divulgue o seu serviço e encontre parceiras na comunidade Ousados.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MuralPage,
});

function MuralPage() {
  const queryClient = useQueryClient();
  const { data: member, isLoading: memberLoading } = useMember();
  const { data: offers, isLoading: offersLoading } = useMuralOffers();
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<MuralOffer | null>(null);

  const allOffers = useMemo(() => offers ?? [], [offers]);
  const myOffers = useMemo(
    () => allOffers.filter((offer) => offer.user_id === member?.userId),
    [allOffers, member?.userId],
  );
  const loading = memberLoading || offersLoading;

  const visibleOffers = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return allOffers;
    return allOffers.filter((offer) =>
      [offer.nome, offer.profissao, offer.descricao].join(" ").toLowerCase().includes(term),
    );
  }, [allOffers, query]);

  function openCreate() {
    setEditingOffer(null);
    setDialogOpen(true);
  }

  function openEdit(offer: MuralOffer) {
    setEditingOffer(offer);
    setDialogOpen(true);
  }

  async function handleDelete(offer: MuralOffer) {
    try {
      await deleteMuralOffer(offer.id);
      await queryClient.invalidateQueries({ queryKey: muralOffersKey });
      toast.success("Oferta excluída.");
    } catch {
      toast.error("Não foi possível excluir a oferta. Tente novamente.");
    }
  }

  return (
    <PageContainer>
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#123a6b_0%,#0e2748_45%,#6d4b12_100%)] p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -right-12 -top-12 size-52 rounded-full bg-white/10" />
        <div className="absolute -bottom-20 left-16 size-60 rounded-full bg-[#d4af37]/10" />
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
            <Sparkles className="size-3.5" /> Mural de ofertas
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">
            Divulgue o que você faz
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-white/85 sm:text-base">
            Publique suas ofertas de serviços com texto e imagem, e receba contatos direto no
            WhatsApp. Sem limite de ofertas por pessoa.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <Megaphone className="size-4" /> {allOffers.length} ofertas no mural
            </span>
            {myOffers.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Plus className="size-4" /> {myOffers.length} suas
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold">Cadastre sua oferta</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Preencha seus dados, adicione uma foto e descreva o seu serviço. Você pode publicar
              quantas ofertas quiser, a qualquer momento.
            </p>
          </div>
          <Button type="button" variant="hero" onClick={openCreate}>
            <Plus className="size-4" /> Publicar oferta
          </Button>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nome, profissão ou serviço"
            aria-label="Buscar ofertas"
            className="pl-9"
          />
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-96 w-full rounded-2xl" />
          ))
        ) : visibleOffers.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-14 text-center">
            <Megaphone className="mx-auto size-9 text-primary" />
            <p className="mt-3 font-semibold">
              {query ? "Nenhuma oferta encontrada" : "Nenhuma oferta publicada ainda"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {query
                ? "Tente outro termo de busca."
                : "Seja a primeira pessoa a divulgar um serviço no mural."}
            </p>
          </div>
        ) : (
          visibleOffers.map((offer) => (
            <MuralOfferCard
              key={offer.id}
              offer={offer}
              isMine={offer.user_id === member?.userId}
              onEdit={() => openEdit(offer)}
              onDelete={() => handleDelete(offer)}
            />
          ))
        )}
      </div>

      {member && (
        <CreateMuralOfferDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          member={{
            userId: member.userId,
            nome: member.nome,
            telefone: member.telefone,
            avatarUrl: member.avatarUrl,
          }}
          existingOffer={editingOffer}
        />
      )}
    </PageContainer>
  );
}
