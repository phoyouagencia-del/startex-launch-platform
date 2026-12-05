-- Ousados — Serviços (mentorias, marketing, criação de sites)
-- Rodar no SQL Editor do Supabase/Lovable. Idempotente.

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  image_url text,
  price_cents integer not null default 0 check (price_cents >= 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint services_title_size check (char_length(title) between 1 and 160),
  constraint services_description_size check (char_length(description) <= 4000)
);

create index if not exists services_active_sort_idx on public.services (active, sort_order);

drop trigger if exists services_touch on public.services;
create trigger services_touch
  before update on public.services
  for each row execute function public.touch_updated_at();

alter table public.services enable row level security;

drop policy if exists "Serviços ativos visíveis" on public.services;
create policy "Serviços ativos visíveis" on public.services
  for select to authenticated
  using (active = true or public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins gerenciam serviços" on public.services;
create policy "Admins gerenciam serviços" on public.services
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

revoke all on public.services from public, anon;
grant select, insert, update, delete on public.services to authenticated;
grant all on public.services to service_role;

-- Leitura das artes dos serviços no bucket 'capas'
drop policy if exists "Capas de serviços" on storage.objects;
create policy "Capas de serviços" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'capas' and (
      public.has_role(auth.uid(), 'admin')
      or exists (
        select 1 from public.services s
        where s.active and s.image_url = storage.objects.name
      )
    )
  );
