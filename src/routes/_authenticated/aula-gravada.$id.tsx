import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, CheckCircle2, ChevronRight, Circle, Film, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecordedLesson } from "@/hooks/use-recorded";
import { youtubeId } from "@/lib/lessons";

export const Route = createFileRoute("/_authenticated/aula-gravada/$id")({
  head: () => ({
    meta: [
      { title: "Aula gravada — 4MEI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RecordedLessonPage,
});

function RecordedLessonPage() {
  const { id } = Route.useParams();
  const q = useRecordedLesson(id);

  if (q.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-8">
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  if (q.isError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex max-w-md items-center gap-3 rounded-xl border border-destructive/40 bg-card p-5 text-left">
          <AlertCircle className="size-5 shrink-0 text-destructive" />
          <p className="flex-1 text-sm">Não foi possível carregar a aula.</p>
          <Button variant="outline" size="sm" onClick={() => q.refetch()}>Tentar de novo</Button>
        </div>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/programas"><ArrowLeft className="size-4" /> Voltar para programas</Link>
        </Button>
      </div>
    );
  }

  const data = q.data;
  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-display text-xl font-semibold">Aula não encontrada</p>
        <p className="mt-2 text-muted-foreground">Ela pode ter sido removida ou ainda não foi publicada.</p>
        <Button asChild className="mt-6">
          <Link to="/programas">Voltar para os programas</Link>
        </Button>
      </div>
    );
  }

  const { lesson, track, siblings, signedVideoUrl } = data;
  const idx = siblings.findIndex((s) => s.id === lesson.id);
  const next = idx >= 0 ? (siblings[idx + 1] as typeof siblings[number] | undefined) : undefined;
  const ytId = youtubeId(lesson.video_url);
  const direct = !ytId ? (signedVideoUrl || lesson.video_url || lesson.video_path) : null;
  const embed = !ytId ? toEmbed(lesson.video_url) : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <Link
        to="/programas"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Voltar para programas
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            {ytId ? (
              <iframe
                className="absolute inset-0 h-full w-full"
                src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`}
                title={lesson.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : embed ? (
              <iframe
                className="absolute inset-0 h-full w-full"
                src={embed}
                title={lesson.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : direct ? (
              <video
                className="absolute inset-0 h-full w-full bg-background"
                src={direct}
                controls
                playsInline
                poster={lesson.thumbnail_url ?? undefined}
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                {lesson.thumbnail_url && (
                  <img src={lesson.thumbnail_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
                )}
                <Film className="relative size-10 text-muted-foreground" />
                <p className="relative max-w-sm text-muted-foreground">O vídeo desta aula ainda não foi enviado.</p>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              {track && <p className="text-sm font-semibold text-primary">{track.title}</p>}
              <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{lesson.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">Aula gravada</p>
            </div>
            {next && (
              <Button asChild variant="hero" className="shrink-0">
                <Link to="/aula-gravada/$id" params={{ id: next.id }}>
                  Próxima <ChevronRight className="size-4" />
                </Link>
              </Button>
            )}
          </div>

          {lesson.description && (
            <div className="mt-6 border-t border-border pt-6">
              <h2 className="font-semibold">Sobre esta aula</h2>
              <p className="mt-2 whitespace-pre-line text-muted-foreground">{lesson.description}</p>
            </div>
          )}
        </div>

        <aside className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nesta trilha</p>
          <ol className="mt-3 space-y-1">
            {siblings.map((s, i) => {
              const active = s.id === lesson.id;
              const done = i < idx;
              return (
                <li key={s.id}>
                  <Link
                    to="/aula-gravada/$id"
                    params={{ id: s.id }}
                    className={`flex items-start gap-3 rounded-lg px-2 py-2 text-sm transition-colors ${
                      active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-surface hover:text-foreground"
                    }`}
                  >
                    <span className="mt-0.5">
                      {done ? <CheckCircle2 className="size-4 text-success" /> : active ? <Play className="size-4 fill-current text-primary" /> : <Circle className="size-4" />}
                    </span>
                    <span className="line-clamp-2">
                      <span className="mr-1 text-xs opacity-60">{i + 1}.</span>
                      {s.title}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}

function toEmbed(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    if (host.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}`;
      const m = u.pathname.match(/\/embed\/([^/?]+)/);
      if (m) return `https://www.youtube.com/embed/${m[1]}`;
    }
    if (host.includes("vimeo.com")) {
      const m = u.pathname.match(/\/(\d+)/);
      if (m) return `https://player.vimeo.com/video/${m[1]}`;
    }
  } catch { return null; }
  return null;
}
