import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Globe, GraduationCap, MapPin, PlayCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { LessonCard, LessonRow } from "@/components/app/LessonCard";
import { BannerCarousel } from "@/components/banners/BannerCarousel";
import { useBanners } from "@/hooks/use-banners";
import { useMember } from "@/hooks/use-member";
import { progressPercent, useCatalog, type TrackWithLessons } from "@/hooks/use-catalog";
import { usePurchasedTrackIds } from "@/hooks/use-programs";
import {
  programPriceCents,
  programProfessor,
  programModality,
  programModalityLabel,
  programAdminBypass,
  type ProgramExtras,
} from "@/lib/programs";
import { firstName, formatBRL } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/programas/")({
  head: () => ({
    meta: [
      { title: "Programas — Ousados" },
      {
        name: "description",
        content:
          "Programas práticos para empreendedores: conhecimento que vira decisão certa para crescer o seu negócio.",
      },
      { property: "og:title", content: "Programas — Ousados" },
      { property: "og:description", content: "Cursos práticos para tirar seu negócio do papel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProgramasPage,
});

type ProgramView = TrackWithLessons & ProgramExtras;

function ProgramasPage() {
  const member = useMember();
  const catalog = useCatalog();
  const banners = useBanners();
  const { purchased, isAdmin } = usePurchasedTrackIds();
  const adminBypass = programAdminBypass(isAdmin);
  const name = firstName(member.data?.nome);

  const programs = (catalog.data?.tracks ?? []) as ProgramView[];

  const continuing = (catalog.data?.lessons ?? []).filter((lesson) => {
    const progress = catalog.data?.progress.get(lesson.id);
    if (!progress || progress.completed) return false;
    return adminBypass || purchased.has(lesson.track_id);
  });

  return (
    <div className="space-y-10 pb-16">
      {(banners.isLoading || (banners.data?.length ?? 0) > 0) && (
        <div className="mx-auto w-full max-w-[1400px] px-4 pt-4 sm:px-8 sm:pt-6">
          {banners.isLoading ? (
            <Skeleton className="aspect-[4/3] w-full rounded-2xl md:aspect-[16/5]" />
          ) : (
            <BannerCarousel banners={banners.data ?? []} />
          )}
        </div>
      )}

      <div className="px-4 sm:px-8">
        {member.isLoading ? (
          <Skeleton className="h-10 w-64" />
        ) : (
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            Boas-vindas{name ? `, ${name}` : ""}!
          </h1>
        )}
        <p className="mt-2 max-w-3xl text-muted-foreground">
          A vantagem de aprender com quem faz: conhecimento prático para tirar ideias do papel,
          decidir melhor e crescer. Escolha um programa, veja o que vai aprender e libere o acesso
          às aulas para aplicar no seu negócio desde a primeira aula.
        </p>
      </div>

      {catalog.isLoading && <ProgramGridSkeleton />}

      {catalog.isError && (
        <div className="mx-4 flex items-center gap-3 rounded-xl border border-destructive/40 bg-card p-5 sm:mx-8">
          <AlertCircle className="size-5 text-destructive" />
          <p className="flex-1">Não foi possível carregar os programas.</p>
          <Button variant="outline" size="sm" onClick={() => catalog.refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {catalog.data && programs.length === 0 && (
        <div className="mx-4 rounded-2xl border border-dashed border-border bg-surface p-10 text-center sm:mx-8">
          <GraduationCap className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-display text-lg font-semibold">Nenhum programa publicado ainda</p>
          <p className="mt-1 text-muted-foreground">
            Os cursos aparecem aqui assim que forem publicados.
          </p>
        </div>
      )}

      {continuing.length > 0 && (
        <LessonRow title="Continuar assistindo" subtitle="Retome de onde você parou.">
          {continuing.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              hasAccess
              percent={progressPercent(catalog.data?.progress.get(lesson.id))}
            />
          ))}
        </LessonRow>
      )}

      {programs.length > 0 && (
        <section className="px-4 sm:px-8">
          <h2 className="text-xl font-bold sm:text-2xl">Programas disponíveis</h2>
          <p className="text-sm text-muted-foreground">
            Cursos completos e práticos: você garante o acesso às aulas e aplica cada conhecimento
            no seu negócio, no seu ritmo.
          </p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {programs.map((program) => (
              <ProgramCard
                key={program.id}
                program={program}
                owned={adminBypass || purchased.has(program.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ProgramCard({ program, owned }: { program: ProgramView; owned: boolean }) {
  const price = programPriceCents(program);
  const professor = programProfessor(program);
  const modality = programModality(program);
  return (
    <Link
      to="/programas/$id"
      params={{ id: program.id }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card outline-none transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-raised">
        {program.cover_url ? (
          <img
            src={program.cover_url}
            alt=""
            loading="lazy"
            width={1280}
            height={800}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full bg-gradient-brand opacity-40" />
        )}
        <div className="absolute inset-0 bg-card-shade" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {owned ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-primary-foreground">
              <CheckCircle2 className="size-3" /> Seu acesso
            </span>
          ) : (
            <span className="rounded-md bg-background/80 px-2 py-0.5 text-[11px] font-semibold uppercase text-foreground">
              {program.lessons.length} aulas
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-md bg-background/80 px-2 py-0.5 text-[11px] font-semibold uppercase text-foreground">
            {modality === "presencial" ? (
              <MapPin className="size-3" />
            ) : (
              <Globe className="size-3" />
            )}
            {programModalityLabel(modality)}
          </span>
        </div>
        <span className="absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full bg-background/80 text-primary opacity-0 transition-opacity group-hover:opacity-100">
          {owned ? <PlayCircle className="size-5" /> : <GraduationCap className="size-5" />}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-display text-lg font-semibold leading-snug group-hover:text-foreground">
          {program.title}
        </h3>
        {professor && <p className="text-xs font-medium text-primary">com {professor}</p>}
        <p className="line-clamp-2 text-sm text-muted-foreground">{program.description}</p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="text-base font-bold">
            {price > 0 ? formatBRL(price, { compact: true }) : "Gratuito"}
          </span>
          <span className="text-sm font-semibold text-primary">
            {owned ? "Assistir" : "Ver programa"}
          </span>
        </div>
      </div>
    </Link>
  );
}

function ProgramGridSkeleton() {
  return (
    <div className="grid gap-6 px-4 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-full" />
        </div>
      ))}
    </div>
  );
}
