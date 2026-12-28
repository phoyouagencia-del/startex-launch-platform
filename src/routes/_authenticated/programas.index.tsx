import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Globe, GraduationCap, MapPin, Play, PlayCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { BannerCarousel } from "@/components/banners/BannerCarousel";
import { useBanners } from "@/hooks/use-banners";
import { useMember } from "@/hooks/use-member";
import { useCatalog, type TrackWithLessons } from "@/hooks/use-catalog";
import { usePurchasedTrackIds } from "@/hooks/use-programs";
import { useRecordedLibrary } from "@/hooks/use-recorded";
import type { RecordedLesson, RecordedTrackWithLessons } from "@/lib/recorded";
import { resolveStorageUrl } from "@/lib/storage";
import {
  programPriceCents,
  programProfessor,
  programModality,
  programModalityLabel,
  programAdminBypass,
  type ProgramExtras,
} from "@/lib/programs";
import { firstName, formatBRL, formatDuration } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/programas/")({
  head: () => ({
    meta: [
      { title: "Programas — 4MEI" },
      {
        name: "description",
        content:
          "Programas práticos para empreendedores: conhecimento que vira decisão certa para crescer o seu negócio.",
      },
      { property: "og:title", content: "Programas — 4MEI" },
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
  const recorded = useRecordedLibrary();
  const adminBypass = programAdminBypass(isAdmin);
  const name = firstName(member.data?.nome);

  const programs = (catalog.data?.tracks ?? []) as ProgramView[];
  const recordedTracks = recorded.data ?? [];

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
          Encontre o seu programa ideal e eleve o potencial da sua empresa com estratégias práticas
          e soluções orientadas a resultados.
        </p>
      </div>

      <RecordedSection
        loading={recorded.isLoading}
        error={recorded.isError}
        tracks={recordedTracks}
        onRetry={() => recorded.refetch()}
      />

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

function RecordedSection({
  loading,
  error,
  tracks,
  onRetry,
}: {
  loading: boolean;
  error: boolean;
  tracks: RecordedTrackWithLessons[];
  onRetry: () => void;
}) {
  const hasAny = tracks.some((t) => t.lessons.length > 0);
  return (
    <section className="space-y-5 px-4 sm:px-8">
      <div>
        <h2 className="text-xl font-bold sm:text-2xl">Aulas gravadas</h2>
        <p className="text-sm text-muted-foreground">
          Assista às aulas ao vivo que já aconteceram, organizadas por trilhas.
        </p>
      </div>

      {loading && (
        <div className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="w-[260px] shrink-0 space-y-2 sm:w-[300px]">
                <Skeleton className="aspect-video w-full rounded-xl" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-destructive/40 bg-card p-4">
          <AlertCircle className="size-5 text-destructive" />
          <p className="flex-1 text-sm">Não foi possível carregar as aulas gravadas.</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Tentar de novo
          </Button>
        </div>
      )}

      {!loading && !error && !hasAny && (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
          <Play className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-display text-base font-semibold">Nenhuma aula gravada disponível ainda</p>
          <p className="mt-1 text-sm text-muted-foreground">
            As gravações das aulas ao vivo aparecerão aqui em breve.
          </p>
        </div>
      )}

      {!loading &&
        !error &&
        tracks.map((track) =>
          track.lessons.length === 0 ? null : (
            <div key={track.id} className="space-y-3">
              <div>
                <h3 className="text-lg font-semibold">{track.title}</h3>
                {track.description && (
                  <p className="text-sm text-muted-foreground">{track.description}</p>
                )}
              </div>
              <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
                {track.lessons.map((lesson) => (
                  <RecordedLessonCard key={lesson.id} lesson={lesson} trackTitle={track.title} />
                ))}
              </div>
            </div>
          ),
        )}
    </section>
  );
}

function RecordedCoverImage({ url }: { url: string | null }) {
  const [src, setSrc] = useState<string | null>(url);
  const retried = useRef(false);

  useEffect(() => {
    retried.current = false;
    setSrc(url);
  }, [url]);

  if (!src) return <div className="h-full w-full bg-gradient-brand opacity-40" />;

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      width={1280}
      height={720}
      className="h-full w-full object-cover transition-transform duration-500 group-hover/card:scale-105"
      onError={() => {
        if (retried.current) {
          setSrc(null);
          return;
        }
        retried.current = true;
        void resolveStorageUrl(src, "capas").then((next) => {
          if (next && next !== src) setSrc(next);
          else setSrc(null);
        });
      }}
    />
  );
}

function RecordedLessonCard({ lesson }: { lesson: RecordedLesson; trackTitle: string }) {
  return (
    <Link
      to="/aula-gravada/$id"
      params={{ id: lesson.id }}
      className="group/card relative block w-[72vw] shrink-0 snap-start outline-none sm:w-[300px] lg:w-[320px]"
    >
      <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-surface-raised shadow-card transition-all duration-300 group-hover/card:z-10 group-hover/card:scale-[1.04] group-hover/card:border-primary/60 group-focus-visible/card:ring-2 group-focus-visible/card:ring-ring">
        <RecordedCoverImage url={lesson.thumbnail_url} />
        <div className="absolute inset-0 bg-card-shade" />
        <div className="absolute left-2 top-2 flex gap-1.5">
          <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-primary-foreground">
            Aula gravada
          </span>
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/90 text-primary-foreground opacity-0 transition-opacity group-hover/card:opacity-100">
            <Play className="size-5 fill-current" />
          </span>
        </div>
        <span className="absolute bottom-2 right-2 rounded bg-background/80 px-1.5 py-0.5 text-xs font-medium">
          Assistir
        </span>
      </div>
      <div className="mt-2 px-0.5">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground/90 group-hover/card:text-foreground">
          {lesson.title}
        </p>
        {lesson.description && (
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{lesson.description}</p>
        )}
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
