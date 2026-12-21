import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, Film, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/app/AppShell";
import { useRecordedLibrary } from "@/hooks/use-recorded";
import type { RecordedLesson } from "@/lib/recorded";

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
  const lib = useRecordedLibrary();

  if (lib.isLoading) {
    return (
      <PageContainer>
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="mt-4 h-8 w-2/3" />
      </PageContainer>
    );
  }
  if (lib.isError) {
    return (
      <PageContainer>
        <div className="flex items-center gap-3 rounded-xl border border-destructive/40 bg-card p-5">
          <AlertCircle className="size-5 text-destructive" />
          <p className="flex-1">Não foi possível carregar a aula.</p>
          <Button variant="outline" size="sm" onClick={() => lib.refetch()}>Tentar de novo</Button>
        </div>
      </PageContainer>
    );
  }

  let lesson: RecordedLesson | null = null;
  let trackTitle = "";
  for (const t of lib.data ?? []) {
    const found = t.lessons.find((l) => l.id === id);
    if (found) { lesson = found; trackTitle = t.title; break; }
  }

  if (!lesson) {
    return (
      <PageContainer>
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="font-display text-lg font-semibold">Aula não encontrada</p>
          <p className="mt-1 text-muted-foreground">Ela pode ter sido removida ou não está publicada.</p>
          <Button asChild className="mt-4" variant="outline"><Link to="/programas">Voltar</Link></Button>
        </div>
      </PageContainer>
    );
  }

  const embed = toEmbed(lesson.video_url);
  const direct = !embed ? (lesson.video_url || lesson.video_path) : null;

  return (
    <PageContainer>
      <p className="text-sm font-medium text-primary">{trackTitle}</p>
      <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{lesson.title}</h1>

      <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-black shadow-card">
        {embed ? (
          <div className="aspect-video w-full">
            <iframe src={embed} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen title={lesson.title} />
          </div>
        ) : direct ? (
          <video className="aspect-video w-full" controls src={direct} poster={lesson.thumbnail_url ?? undefined} />
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-surface text-muted-foreground">
            <Film className="size-10" />
            <p>Vídeo ainda não disponível.</p>
          </div>
        )}
      </div>

      {lesson.description && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Sobre esta aula</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{lesson.description}</p>
        </div>
      )}

      <div className="mt-6">
        <Button asChild variant="outline"><Link to="/programas"><Play className="size-4" /> Ver mais aulas</Link></Button>
      </div>
    </PageContainer>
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
