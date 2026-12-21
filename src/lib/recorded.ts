import { supabase } from "@/integrations/supabase/client";
import { resolveStorageUrl } from "@/lib/storage";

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

async function resolveMaybeStorage(value: string | null | undefined): Promise<string | null> {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return (await resolveStorageUrl(value)) ?? value;
}

export async function fetchRecordedLibrary(): Promise<RecordedTrackWithLessons[]> {
  const [tracksRes, lessonsRes] = await Promise.all([
    db.from("recorded_tracks").select("*").eq("published", true).order("position", { ascending: true }),
    db.from("recorded_lessons").select("*").eq("published", true).order("position", { ascending: true }),
  ]);
  if (tracksRes.error) throw tracksRes.error;
  const tracks = (tracksRes.data ?? []) as RecordedTrack[];
  const lessons = await Promise.all(
    ((lessonsRes.error ? [] : lessonsRes.data) ?? []).map(async (l: RecordedLesson) => ({
      ...l,
      thumbnail_url: await resolveMaybeStorage(l.thumbnail_url),
    })),
  );
  return tracks.map((t) => ({ ...t, lessons: lessons.filter((l) => l.track_id === t.id) }));
}

export async function fetchRecordedLesson(id: string) {
  const { data: lesson, error } = await db.from("recorded_lessons").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!lesson) return null;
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
    siblings: ((siblingsRes.data ?? []) as RecordedLesson[]).map((s) => ({ ...s })),
    signedVideoUrl,
  };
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

