-- Programas (cursos) vendidos individualmente.
-- Execute no SQL Editor do Supabase (produção). Script idempotente.

-- 1) Novos campos de curso na tabela tracks (trilhas viram "programas")
alter table public.tracks
  add column if not exists price_cents integer not null default 0,
  add column if not exists professor text not null default '',
  add column if not exists full_description text not null default '',
  add column if not exists curriculum jsonb not null default '[]'::jsonb,
  add column if not exists modality text not null default 'online'
    check (modality in ('online', 'presencial'));

-- 2) Compras de curso (libera o acesso às aulas do programa comprado)
create table if not exists public.course_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete cascade,
  status text not null default 'paid' check (status in ('pending', 'paid', 'canceled', 'refunded')),
  provider text,
  provider_payment_intent_id text,
  amount_cents integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, track_id)
);

create index if not exists course_purchases_user_idx on public.course_purchases (user_id);
create index if not exists course_purchases_track_idx on public.course_purchases (track_id);

-- 3) updated_at automático
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists course_purchases_touch on public.course_purchases;
create trigger course_purchases_touch
  before update on public.course_purchases
  for each row execute function public.touch_updated_at();

-- 4) RLS: o aluno vê as próprias compras; admin gerencia tudo
alter table public.course_purchases enable row level security;

drop policy if exists "course_purchases read own" on public.course_purchases;
create policy "course_purchases read own"
  on public.course_purchases for select
  to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

drop policy if exists "course_purchases admin write" on public.course_purchases;
create policy "course_purchases admin write"
  on public.course_purchases for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

grant select on public.course_purchases to authenticated;
grant all on public.course_purchases to service_role;

-- 5) Acesso ao programa: admin ou compra paga
create or replace function public.has_course_access(_user_id uuid, _track_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.has_role(_user_id, 'admin')
    or exists (
      select 1
      from public.course_purchases cp
      where cp.user_id = _user_id
        and cp.track_id = _track_id
        and cp.status = 'paid'
    );
$$;

grant execute on function public.has_course_access(uuid, uuid) to authenticated;
