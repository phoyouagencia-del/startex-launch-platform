-- Programas com dois meios de pagamento: Mercado Pago ou Hotmart (link de checkout).
-- Execute no SQL Editor do Supabase/Lovable Cloud. Script idempotente.

begin;

-- 1) Forma de pagamento e link da Hotmart por programa (tracks)
alter table public.tracks
  add column if not exists payment_method text not null default 'mercadopago',
  add column if not exists hotmart_checkout_url text;

alter table public.tracks drop constraint if exists tracks_payment_method_check;
alter table public.tracks
  add constraint tracks_payment_method_check
  check (payment_method in ('mercadopago', 'hotmart'));

create index if not exists tracks_hotmart_checkout_idx
  on public.tracks (hotmart_checkout_url)
  where hotmart_checkout_url is not null;

-- 2) Rastreio do e-mail usado na compra (auditoria; não altera regras de acesso)
alter table public.course_purchases
  add column if not exists buyer_email text;

create index if not exists course_purchases_buyer_email_idx
  on public.course_purchases (lower(buyer_email))
  where buyer_email is not null;

-- 3) Compras Hotmart feitas antes do aluno ter conta na plataforma (resgate automático)
create table if not exists public.hotmart_pending_access (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  track_id uuid not null references public.tracks(id) on delete cascade,
  status text not null default 'paid' check (status in ('pending', 'paid', 'canceled', 'refunded')),
  provider_payment_intent_id text,
  amount_cents integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (email, track_id)
);

create index if not exists hotmart_pending_access_email_idx
  on public.hotmart_pending_access (email);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists hotmart_pending_access_touch on public.hotmart_pending_access;
create trigger hotmart_pending_access_touch
  before update on public.hotmart_pending_access
  for each row execute function public.touch_updated_at();

alter table public.hotmart_pending_access enable row level security;

drop policy if exists "hotmart_pending_access admin read" on public.hotmart_pending_access;
create policy "hotmart_pending_access admin read"
  on public.hotmart_pending_access for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "hotmart_pending_access admin write" on public.hotmart_pending_access;
create policy "hotmart_pending_access admin write"
  on public.hotmart_pending_access for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

revoke all on public.hotmart_pending_access from public, anon;
grant select on public.hotmart_pending_access to authenticated;
grant all on public.hotmart_pending_access to service_role;

-- 4) Busca segura de user_id pelo e-mail (somente service_role / webhook)
create or replace function public.find_user_id_by_email(_email text)
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.id
  from auth.users u
  where u.email is not null
    and lower(u.email) = lower(btrim(_email))
  order by u.created_at asc
  limit 1;
$$;

revoke all on function public.find_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.find_user_id_by_email(text) to service_role;

-- 5) Resgate automático quando o comprador cria conta ou atualiza o e-mail
create or replace function public.claim_hotmart_pending_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null and btrim(new.email) <> '' then
    insert into public.course_purchases (
      user_id,
      track_id,
      status,
      provider,
      provider_payment_intent_id,
      amount_cents,
      buyer_email
    )
    select
      new.id,
      hpa.track_id,
      hpa.status,
      'hotmart',
      hpa.provider_payment_intent_id,
      hpa.amount_cents,
      lower(btrim(new.email))
    from public.hotmart_pending_access hpa
    where hpa.email = lower(btrim(new.email))
    on conflict (user_id, track_id) do nothing;

    delete from public.hotmart_pending_access
    where email = lower(btrim(new.email));
  end if;
  return new;
end;
$$;

drop trigger if exists hotmart_claim_pending_access on auth.users;
create trigger hotmart_claim_pending_access
  after insert or update of email on auth.users
  for each row execute function public.claim_hotmart_pending_access();

-- 6) Permite configurar o webhook da Hotmart na tabela payment_settings (provider = 'hotmart')
alter table public.payment_settings drop constraint if exists payment_settings_provider_check;
alter table public.payment_settings
  add constraint payment_settings_provider_check
  check (provider in ('mercadopago', 'hotmart'));

insert into public.payment_settings (provider, enabled)
values ('hotmart', false)
on conflict (provider) do nothing;

commit;
