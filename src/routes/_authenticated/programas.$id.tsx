import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Globe,
  GraduationCap,
  Lock,
  MapPin,
  PlayCircle,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LessonCard, LessonRow } from "@/components/app/LessonCard";
import { progressPercent, useCatalog, type TrackWithLessons } from "@/hooks/use-catalog";
import { memberQueryKey, useMember } from "@/hooks/use-member";
import { usePurchasedTrackIds } from "@/hooks/use-programs";
import { getPaymentAdapter, isDemoMode } from "@/lib/payments";
import {
  programAdminBypass,
  programCurriculum,
  programFullDescription,
  programModality,
  programModalityLabel,
  programPriceCents,
  programProfessor,
  purchasesQueryKey,
  type ProgramExtras,
} from "@/lib/programs";
import {
  buildHotmartCheckoutUrl,
  isValidHotmartCheckoutUrl,
  programPaymentMethod,
  type ProgramPaymentExtras,
} from "@/lib/hotmart";
import { formatBRL, formatDuration } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/programas/$id")({
  validateSearch: (search: Record<string, unknown>): { compra?: "ok" } =>
    search["compra"] === "ok" ? { compra: "ok" } : {},
  head: () => ({
    meta: [
      { title: "Programa — 4MEI" },
      {
        name: "description",
        content:
          "Conheça o conteúdo do programa e libere seu acesso: conhecimento prático para aplicar no seu negócio e crescer.",
      },
      { property: "og:title", content: "Programa — 4MEI" },
      {
        property: "og:description",
        content: "Conhecimento prático para empreendedores aplicarem no negócio e crescerem.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProgramaPage,
});

type ProgramView = TrackWithLessons & ProgramExtras & ProgramPaymentExtras;

function ProgramaPage() {
  const { id } = Route.useParams();
  const { compra } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const catalog = useCatalog();
  const member = useMember();
  const { purchased, isAdmin, refetch: refetchPurchases } = usePurchasedTrackIds();
  const [buying, setBuying] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);

  const program = (catalog.data?.tracks.find((track) => track.id === id) ??
    null) as ProgramView | null;
  const price = program ? programPriceCents(program) : 0;
  const paymentMethod = program ? programPaymentMethod(program) : "mercadopago";
  const hasAccess =
    programAdminBypass(isAdmin) || purchased.has(id) || (program !== null && price === 0);
  const firstLesson = program?.lessons[0];
  const hasAccessRef = useRef(hasAccess);
  const userId = member.data?.userId ?? "";

  useEffect(() => {
    hasAccessRef.current = hasAccess;
  }, [hasAccess]);

  useEffect(() => {
    if (compra !== "ok") return;
    let attempts = 0;
    let finished = false;

    const clearFlag = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(interval);
      void navigate({ search: {}, replace: true });
    };

    const refresh = async () => {
      attempts += 1;
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: purchasesQueryKey(userId),
          refetchType: "active",
        }),
        queryClient.invalidateQueries({ queryKey: memberQueryKey, refetchType: "active" }),
      ]);
      if (hasAccessRef.current) {
        toast.success("Pagamento confirmado! Acesso ao programa liberado.");
        clearFlag();
      } else if (attempts >= 15) {
        toast.info(
          "Pagamento recebido. Se o acesso não aparecer em instantes, fale com a equipe 4MEI.",
        );
        clearFlag();
      }
    };

    const interval = window.setInterval(() => void refresh(), 2000);
    void refresh();

    return () => {
      finished = true;
      window.clearInterval(interval);
    };
  }, [compra, navigate, queryClient, userId]);

  async function handleBuy() {
    if (!program) return;
    setBuying(true);
    try {
      if (programPaymentMethod(program) === "hotmart") {
        const link = program.hotmart_checkout_url ?? "";
        if (!isValidHotmartCheckoutUrl(link)) {
          toast.error(
            "O link de pagamento da Hotmart deste programa ainda não foi configurado. Avise a equipe 4MEI.",
          );
          return;
        }
        if (isDemoMode()) {
          await navigate({
            to: "/programas/$id",
            params: { id: program.id },
            search: { compra: "ok" },
          });
          return;
        }
        window.location.href = buildHotmartCheckoutUrl({
          checkoutUrl: link,
          trackId: program.id,
          buyerEmail: member.data?.email,
          buyerName: member.data?.nome,
        });
        return;
      }

      const adapter = getPaymentAdapter();
      const origin = window.location.origin;
      const result = await adapter.createCheckout({
        kind: "course",
        trackId: program.id,
        successUrl: `${origin}/programas/${program.id}?compra=ok`,
        cancelUrl: `${origin}/programas/${program.id}`,
      });
      if ("url" in result) {
        if (isDemoMode()) {
          await navigate({
            to: "/programas/$id",
            params: { id: program.id },
            search: { compra: "ok" },
          });
          return;
        }
        window.location.href = result.url;
        return;
      }
      toast.error(result.message);
    } catch {
      toast.error("Não foi possível iniciar o pagamento. Tente novamente.");
    } finally {
      setBuying(false);
    }
  }

  async function handleCheckPayment() {
    if (!program) return;
    setCheckingPayment(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: purchasesQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: memberQueryKey }),
      ]);
      const result = await refetchPurchases();
      if (result.data?.includes(program.id)) {
        toast.success("Pagamento confirmado! Acesso ao programa liberado.");
      } else {
        toast.info(
          "A confirmação ainda não chegou. Aguarde alguns instantes e confira se o e-mail usado no pagamento da Hotmart é o mesmo da sua conta 4MEI.",
        );
      }
    } finally {
      setCheckingPayment(false);
    }
  }

  if (catalog.isLoading || member.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-8">
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  if (!program) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-display text-xl font-semibold">Programa não encontrado</p>
        <p className="mt-2 text-muted-foreground">
          Ele pode ter sido removido ou ainda não foi publicado.
        </p>
        <Button asChild className="mt-6">
          <Link to="/programas">Voltar para os programas</Link>
        </Button>
      </div>
    );
  }

  const professor = programProfessor(program);
  const learn = programCurriculum(program);
  const description = programFullDescription(program);
  const modality = programModality(program);
  const continueLessons = program.lessons.filter((lesson) => {
    const lessonProgress = catalog.data?.progress.get(lesson.id);
    if (!lessonProgress || lessonProgress.completed) return false;
    return hasAccess || lesson.is_free_preview;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <Link
        to="/programas"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Programas
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            {program.cover_url ? (
              <img
                src={program.cover_url}
                alt={program.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-gradient-brand opacity-40" />
            )}
            <div className="absolute inset-0 bg-card-shade" />
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
              <span className="rounded-md bg-background/80 px-2 py-0.5 text-[11px] font-semibold uppercase text-foreground">
                {program.lessons.length} aulas
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-background/80 px-2 py-0.5 text-[11px] font-semibold uppercase text-foreground">
                {modality === "presencial" ? (
                  <MapPin className="size-3" />
                ) : (
                  <Globe className="size-3" />
                )}
                {programModalityLabel(modality)}
              </span>
              {hasAccess && (
                <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-primary-foreground">
                  Acesso liberado
                </span>
              )}
            </div>
          </div>

          <div className="mt-6">
            <h1 className="text-2xl font-bold sm:text-3xl">{program.title}</h1>
            {professor && (
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                <UserRound className="size-4" /> Professor(a): {professor}
              </p>
            )}
            {description && (
              <p className="mt-4 whitespace-pre-line leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
          </div>

          {learn.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-bold">O que você vai aprender</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {learn.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {continueLessons.length > 0 && (
            <div className="mt-8">
              <LessonRow
                title="Continuar assistindo"
                subtitle="Retome de onde você parou."
                padded={false}
              >
                {continueLessons.map((lesson) => (
                  <LessonCard
                    key={lesson.id}
                    lesson={lesson}
                    hasAccess={hasAccess}
                    percent={progressPercent(catalog.data?.progress.get(lesson.id))}
                  />
                ))}
              </LessonRow>
            </div>
          )}

          <section className="mt-8">
            <h2 className="text-lg font-bold">Conteúdo do programa</h2>
            <ol className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {program.lessons.map((lesson, index) => {
                const unlocked = hasAccess || lesson.is_free_preview;
                return (
                  <li key={lesson.id}>
                    <Link
                      to="/aula/$id"
                      params={{ id: lesson.id }}
                      className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-secondary"
                    >
                      <span className="w-6 text-center font-display font-bold text-primary/70">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 font-medium text-foreground">
                          {lesson.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDuration(lesson.duration_seconds)}
                          {lesson.is_free_preview ? " · Amostra grátis" : ""}
                        </span>
                      </span>
                      {unlocked ? (
                        <PlayCircle className="size-4 shrink-0 text-primary" />
                      ) : (
                        <Lock className="size-4 shrink-0 text-muted-foreground" />
                      )}
                    </Link>
                  </li>
                );
              })}
              {program.lessons.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                  O conteúdo deste programa será publicado em breve.
                </li>
              )}
            </ol>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {hasAccess ? "Você tem acesso" : "Investimento"}
            </p>
            <p className="mt-1 text-3xl font-extrabold">
              {price > 0 ? formatBRL(price, { compact: true }) : "Gratuito"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Pagamento único · acesso às aulas do programa.
            </p>
            <p className="mt-2 text-sm font-medium text-foreground">
              Conhecimento prático para aplicar no seu negócio desde a primeira aula.
            </p>

            {hasAccess ? (
              firstLesson ? (
                <Button asChild variant="hero" size="lg" className="mt-4 w-full">
                  <Link to="/aula/$id" params={{ id: firstLesson.id }}>
                    Assistir aulas <ChevronRight />
                  </Link>
                </Button>
              ) : (
                <p className="mt-4 rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">
                  As aulas serão liberadas em breve.
                </p>
              )
            ) : (
              <>
                <Button
                  variant="hero"
                  size="lg"
                  className="mt-4 w-full"
                  onClick={() => void handleBuy()}
                  disabled={buying}
                >
                  {buying
                    ? "Abrindo pagamento..."
                    : price > 0
                      ? `Comprar por ${formatBRL(price, { compact: true })}`
                      : "Comprar agora"}
                </Button>
                {paymentMethod === "hotmart" && price > 0 && (
                  <>
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      Checkout seguro pela <strong>Hotmart</strong>. Mantenha o mesmo e-mail da sua
                      conta 4MEI para liberar o acesso automaticamente.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => void handleCheckPayment()}
                      disabled={buying || checkingPayment}
                    >
                      {checkingPayment ? "Verificando..." : "Já paguei? Verificar acesso"}
                    </Button>
                  </>
                )}
              </>
            )}

            <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <GraduationCap className="size-4 text-primary" /> {program.lessons.length} aulas
                gravadas
              </li>
              <li className="flex items-center gap-2">
                {modality === "presencial" ? (
                  <MapPin className="size-4 text-primary" />
                ) : (
                  <Globe className="size-4 text-primary" />
                )}
                {programModalityLabel(modality)}
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-primary" /> Acesso imediato após a compra
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
