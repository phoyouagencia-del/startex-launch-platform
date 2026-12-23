import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isExternalUrl, resolveStorageUrl } from "@/lib/storage";

export type RecordedTrack = {
  id: string;
  title: string;
  description: string;
  position: number;
  published: boolean;
  created_at?: string;
  updated_at?: string;
};

export type RecordedLesson = {
  id: string;
  track_id: string;
  title: string;
  description: string;
  thumbnail_url: string | null;
  video_url: string | null;
  video_path: string | null;
  position: number;
  published: boolean;
  created_at?: string;
  updated_at?: string;
};

export type RecordedTrackWithLessons = RecordedTrack & { lessons: RecordedLesson[] };

export const recordedKey = ["recorded-library"] as const;
export const adminRecordedTracksKey = ["admin", "recorded-tracks"] as const;
export const adminRecordedLessonsKey = ["admin", "recorded-lessons"] as const;

type Db = {
  from(table: string): {
    select(columns?: string): any;
    insert(row: Record<string, unknown> | Record<string, unknown>[]): any;
    update(row: Record<string, unknown>): any;
    delete(): any;
  };
};
const db = supabase as unknown as Db;

export function recordedImageOptions(value: string | null | undefined) {
  return queryOptions({
    queryKey: ["recorded-image", value],
    queryFn: () => (value ? resolveStorageUrl(value, "capas") : Promise.resolve(null)),
    initialData: value && isExternalUrl(value) ? value : undefined,
    staleTime: 45 * 60 * 1000,
    gcTime: 45 * 60 * 1000,
    retry: 1,
  });
}

async function resolveMaybeStorage(value: string | null | undefined): Promise<string | null> {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return resolveStorageUrl(value, "capas");
}

const DEMO_RECORDED_LIBRARY: RecordedTrackWithLessons[] = [
  {
    id: "demo-track-1",
    title: "Aulas ao vivo - Março",
    description: "Gravações das aulas ao vivo realizadas neste mês.",
    position: 1,
    published: true,
    lessons: [
      {
        id: "demo-rec-1",
        track_id: "demo-track-1",
        title: "Como organizar o caixa do seu negócio",
        description: "Passo a passo prático para separar contas, controlar entradas e saídas e evitar apertos no fim do mês.",
        thumbnail_url: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&h=450&fit=crop",
        video_url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        video_path: null,
        position: 1,
        published: true,
      },
      {
        id: "demo-rec-2",
        track_id: "demo-track-1",
        title: "Precificação: quanto cobrar pelo seu produto",
        description: "Aprenda a calcular custos, margem e preço de venda com confiança para lucrar de verdade.",
        thumbnail_url: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&h=450&fit=crop",
        video_url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        video_path: null,
        position: 2,
        published: true,
      },
      {
        id: "demo-rec-3",
        track_id: "demo-track-1",
        title: "Vendas no WhatsApp sem ser invasivo",
        description: "Estratégias simples para abordar clientes, tirar dúvidas e fechar vendas pelo WhatsApp.",
        thumbnail_url: "https://images.unsplash.com/photo-1557804506-669a67965ba0?w=800&h=450&fit=crop",
        video_url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        video_path: null,
        position: 3,
        published: true,
      },
    ],
  },
  {
    id: "demo-track-2",
    title: "Mentorias e Hot Seats",
    description: "Momentos de mentoria com análise de negócios reais.",
    position: 2,
    published: true,
    lessons: [
      {
        id: "demo-rec-4",
        track_id: "demo-track-2",
        title: "Hot Seat: primeiros passos para validar sua ideia",
        description: "Análise ao vivo de um negócio em fase inicial, com próximos passos claros para validar a oferta.",
        thumbnail_url: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=800&h=450&fit=crop",
        video_url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        video_path: null,
        position: 1,
        published: true,
      },
      {
        id: "demo-rec-5",
        track_id: "demo-track-2",
        title: "Mentoria: como atrair os primeiros clientes",
        description: "Dicas práticas para conquistar os primeiros clientes usando rede de contatos e prova social.",
        thumbnail_url: "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&h=450&fit=crop",
        video_url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        video_path: null,
        position: 2,
        published: true,
      },
    ],
  },
];

export async function fetchRecordedLibrary(): Promise<RecordedTrackWithLessons[]> {
  const isDemo = import.meta.env.MODE === "demo";
  try {
    const [tracksRes, lessonsRes] = await Promise.all([
      db.from("recorded_tracks").select("*").eq("published", true).order("position", { ascending: true }),
      db.from("recorded_lessons").select("*").eq("published", true).order("position", { ascending: true }),
    ]);
    if (tracksRes.error) {
      if (isDemo) return DEMO_RECORDED_LIBRARY;
      throw tracksRes.error;
    }
    const tracks = (tracksRes.data ?? []) as RecordedTrack[];
    const lessons = await Promise.all(
      ((lessonsRes.error ? [] : lessonsRes.data) ?? []).map(async (l: RecordedLesson) => ({
        ...l,
        thumbnail_url: await resolveMaybeStorage(l.thumbnail_url),
      })),
    );
    const result = tracks.map((t) => ({ ...t, lessons: lessons.filter((l) => l.track_id === t.id) }));
    const hasAny = result.some((t) => t.lessons.length > 0);
    if (!hasAny && isDemo) return DEMO_RECORDED_LIBRARY;
    return result;
  } catch (e) {
    if (isDemo) return DEMO_RECORDED_LIBRARY;
    throw e;
  }
}

function demoRecordedLesson(id: string) {
  for (const t of DEMO_RECORDED_LIBRARY) {
    const lesson = t.lessons.find((l) => l.id === id);
    if (lesson) {
      return {
        lesson,
        track: { id: t.id, title: t.title },
        siblings: t.lessons.map((l) => ({ id: l.id, title: l.title, position: l.position, thumbnail_url: l.thumbnail_url })),
        signedVideoUrl: null as string | null,
      };
    }
  }
  return null;
}

export async function fetchRecordedLesson(id: string) {
  const isDemo = import.meta.env.MODE === "demo";
  if (isDemo && id.startsWith("demo-rec-")) return demoRecordedLesson(id);
  try {
    const { data: lesson, error } = await db.from("recorded_lessons").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!lesson) {
      if (isDemo) return demoRecordedLesson(id);
      return null;
    }
    const [trackRes, siblingsRes] = await Promise.all([
      db.from("recorded_tracks").select("id,title").eq("id", lesson.track_id).maybeSingle(),
      db.from("recorded_lessons").select("id,title,position,thumbnail_url").eq("track_id", lesson.track_id).eq("published", true).order("position", { ascending: true }),
    ]);
    let signedVideoUrl: string | null = null;
    const videoPath = (lesson as RecordedLesson).video_path;
    if (videoPath && !/^https?:\/\//i.test(videoPath)) {
      const { data } = await supabase.storage.from("videos").createSignedUrl(videoPath, 60 * 60);
      signedVideoUrl = data?.signedUrl ?? null;
    }
    return {
      lesson: { ...(lesson as RecordedLesson), thumbnail_url: await resolveMaybeStorage((lesson as RecordedLesson).thumbnail_url) },
      track: (trackRes.data as { id: string; title: string } | null) ?? null,
      siblings: await Promise.all(
        ((siblingsRes.data ?? []) as Pick<RecordedLesson, "id" | "title" | "position" | "thumbnail_url">[]).map(async (s) => ({
          ...s,
          thumbnail_url: await resolveMaybeStorage(s.thumbnail_url),
        })),
      ),
      signedVideoUrl,
    };
  } catch (e) {
    if (isDemo) return demoRecordedLesson(id);
    throw e;
  }
}

export async function fetchAdminRecordedTracks(): Promise<RecordedTrack[]> {
  const { data, error } = await db.from("recorded_tracks").select("*").order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []) as RecordedTrack[];
}
export async function fetchAdminRecordedLessons(): Promise<RecordedLesson[]> {
  const { data, error } = await db.from("recorded_lessons").select("*").order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []) as RecordedLesson[];
}

export async function saveRecordedTrack(input: { id?: string; title: string; description?: string; published?: boolean; position?: number }) {
  const payload = {
    title: input.title.trim(),
    description: (input.description ?? "").trim(),
    published: input.published ?? true,
    position: input.position ?? 1,
  };
  if (input.id) {
    const { error } = await db.from("recorded_tracks").update(payload).eq("id", input.id);
    if (error) throw error;
  } else {
    const { error } = await db.from("recorded_tracks").insert(payload);
    if (error) throw error;
  }
}
export async function deleteRecordedTrack(id: string) {
  const { error } = await db.from("recorded_tracks").delete().eq("id", id);
  if (error) throw error;
}

export async function saveRecordedLesson(input: { id?: string; track_id: string; title: string; description?: string; thumbnail_url?: string | null; video_url?: string | null; video_path?: string | null; published?: boolean; position?: number }) {
  const payload = {
    track_id: input.track_id,
    title: input.title.trim(),
    description: (input.description ?? "").trim(),
    thumbnail_url: input.thumbnail_url?.trim() || null,
    video_url: input.video_url?.trim() || null,
    video_path: input.video_path?.trim() || null,
    published: input.published ?? true,
    position: input.position ?? 1,
  };
  if (input.id) {
    const { error } = await db.from("recorded_lessons").update(payload).eq("id", input.id);
    if (error) throw error;
  } else {
    const { error } = await db.from("recorded_lessons").insert(payload);
    if (error) throw error;
  }
}
export async function deleteRecordedLesson(id: string) {
  const { error } = await db.from("recorded_lessons").delete().eq("id", id);
  if (error) throw error;
}

