-- Biblioteca de vídeos gravados (aulas ao vivo gravadas), separada dos programas.
-- Execute no SQL Editor do Supabase. Script idempotente.

create table if not exists public.recorded_tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  position integer not null default 1,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recorded_lessons (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.recorded_tracks(id) on delete cascade,
  title text not null,
  description text not null default '',
  thumbnail_url text,
  video_url text,
  video_path text,
  position integer not null default 1,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recorded_lessons_track_idx on public.recorded_lessons (track_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists recorded_tracks_touch on public.recorded_tracks;
create trigger recorded_tracks_touch before update on public.recorded_tracks
for each row execute function public.touch_updated_at();

drop trigger if exists recorded_lessons_touch on public.recorded_lessons;
create trigger recorded_lessons_touch before update on public.recorded_lessons
for each row execute function public.touch_updated_at();

alter table public.recorded_tracks enable row level security;
alter table public.recorded_lessons enable row level security;

drop policy if exists "recorded_tracks read published" on public.recorded_tracks;
create policy "recorded_tracks read published" on public.recorded_tracks
for select to authenticated
using (published = true or public.has_role(auth.uid(), 'admin'));

drop policy if exists "recorded_tracks admin write" on public.recorded_tracks;
create policy "recorded_tracks admin write" on public.recorded_tracks
for all to authenticated
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "recorded_lessons read published" on public.recorded_lessons;
create policy "recorded_lessons read published" on public.recorded_lessons
for select to authenticated
using (published = true or public.has_role(auth.uid(), 'admin'));

drop policy if exists "recorded_lessons admin write" on public.recorded_lessons;
create policy "recorded_lessons admin write" on public.recorded_lessons
for all to authenticated
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));

grant select on public.recorded_tracks, public.recorded_lessons to authenticated;
grant all on public.recorded_tracks, public.recorded_lessons to service_role;
