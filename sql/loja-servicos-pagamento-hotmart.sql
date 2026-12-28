-- Loja (products) e Serviços (services) com Mercado Pago ou Hotmart (coprodução).
-- Execute no SQL Editor do Supabase/Lovable Cloud. Script idempotente.

begin;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1) Forma de pagamento e link da Hotmart por produto e por serviço
alter table public.products
  add column if not exists payment_method text not null default 'mercadopago',
  add column if not exists hotmart_checkout_url text;

alter table public.products drop constraint if exists products_payment_method_check;
alter table public.products
  add constraint products_payment_method_check
  check (payment_method in ('mercadopago', 'hotmart'));

create index if not exists products_hotmart_checkout_idx
  on public.products (hotmart_checkout_url)
  where hotmart_checkout_url is not null;

alter table public.services
  add column if not exists payment_method text not null default 'mercadopago',
  add column if not exists hotmart_checkout_url text;

alter table public.services drop constraint if exists services_payment_method_check;
alter table public.services
  add constraint services_payment_method_check
  check (payment_method in ('mercadopago', 'hotmart'));

create index if not exists services_hotmart_checkout_idx
  on public.services (hotmart_checkout_url)
  where hotmart_checkout_url is not null;

-- 2) Pedidos da loja: e-mail do comprador + proteção para ninguém marcar o próprio pedido como pago
alter table public.orders
  add column if not exists buyer_email text;

create index if not exists orders_buyer_email_idx
  on public.orders (lower(buyer_email))
  where buyer_email is not null;

alter table public.orders enable row level security;

drop policy if exists "Criar próprio pedido" on public.orders;
create policy "Criar próprio pedido" on public.orders
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (status = 'pending' or public.has_role(auth.uid(), 'admin'))
  );

drop policy if exists "Atualizar próprios pedidos pendentes" on public.orders;
create policy "Atualizar próprios pedidos pendentes" on public.orders
  for update to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'))
  with check (
    (status = 'pending' and provider is distinct from 'hotmart')
    or public.has_role(auth.uid(), 'admin')
  );

revoke update on public.orders from authenticated;
grant update (status) on public.orders to authenticated;

-- 3) Contratações/pedidos de serviços (Mercado Pago e Hotmart)
create table if not exists public.service_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'paid', 'canceled', 'refunded')),
  provider text not null default 'mercadopago',
  provider_session_id text,
  provider_payment_intent_id text,
  amount_cents integer not null default 0,
  buyer_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_orders
  add column if not exists buyer_email text;

create index if not exists service_orders_user_idx on public.service_orders (user_id);
create index if not exists service_orders_service_idx on public.service_orders (service_id);
create index if not exists service_orders_payment_idx
  on public.service_orders (provider_payment_intent_id)
  where provider_payment_intent_id is not null;
create index if not exists service_orders_buyer_email_idx
  on public.service_orders (lower(buyer_email))
  where buyer_email is not null;

drop trigger if exists service_orders_touch on public.service_orders;
create trigger service_orders_touch
  before update on public.service_orders
  for each row execute function public.touch_updated_at();

alter table public.service_orders enable row level security;

drop policy if exists "Ver próprias contratações de serviço" on public.service_orders;
create policy "Ver próprias contratações de serviço" on public.service_orders
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins gerenciam contratações de serviço" on public.service_orders;
create policy "Admins gerenciam contratações de serviço" on public.service_orders
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

revoke all on public.service_orders from public, anon;
grant select on public.service_orders to authenticated;
grant all on public.service_orders to service_role;

-- 4) hotmart_pending_access passa a aceitar programa, produto ou serviço
alter table public.hotmart_pending_access
  alter column track_id drop not null;

alter table public.hotmart_pending_access
  add column if not exists product_id uuid references public.products(id) on delete cascade,
  add column if not exists service_id uuid references public.services(id) on delete cascade;

do $$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.hotmart_pending_access'::regclass
      and c.contype = 'u'
  loop
    execute format('alter table public.hotmart_pending_access drop constraint %I', r.conname);
  end loop;
end $$;

drop index if exists public.hotmart_pending_access_email_track_id_key;

alter table public.hotmart_pending_access
  drop constraint if exists hotmart_pending_access_single_target;
alter table public.hotmart_pending_access
  add constraint hotmart_pending_access_single_target
  check (num_nonnulls(track_id, product_id, service_id) = 1);

create unique index if not exists hotmart_pending_access_email_track_uidx
  on public.hotmart_pending_access (email, track_id)
  where track_id is not null;
create unique index if not exists hotmart_pending_access_email_product_uidx
  on public.hotmart_pending_access (email, product_id)
  where product_id is not null;
create unique index if not exists hotmart_pending_access_email_service_uidx
  on public.hotmart_pending_access (email, service_id)
  where service_id is not null;

-- 5) Busca segura de user_id pelo e-mail (caso o script de programas ainda não tenha sido rodado)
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

alter table public.course_purchases
  add column if not exists buyer_email text;

-- 6) Resgate automático de acessos pendentes quando a pessoa cria conta ou troca o e-mail
create or replace function public.claim_hotmart_pending_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null and btrim(new.email) <> '' then
    begin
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
        'paid',
        'hotmart',
        hpa.provider_payment_intent_id,
        hpa.amount_cents,
        lower(btrim(new.email))
      from public.hotmart_pending_access hpa
      where hpa.email = lower(btrim(new.email))
        and hpa.status = 'paid'
        and hpa.track_id is not null
      on conflict (user_id, track_id) do update
        set status = 'paid',
            provider = 'hotmart',
            provider_payment_intent_id = excluded.provider_payment_intent_id,
            amount_cents = excluded.amount_cents,
            buyer_email = excluded.buyer_email
        where public.course_purchases.status is distinct from 'paid';
    exception when others then
      raise warning 'claim_hotmart_pending_access course_purchases falhou: %', sqlerrm;
    end;

    begin
      update public.orders o
         set status = 'paid',
             provider = 'hotmart',
             provider_payment_intent_id = hpa.provider_payment_intent_id,
             amount_cents = hpa.amount_cents,
             buyer_email = lower(btrim(new.email)),
             updated_at = now()
        from public.hotmart_pending_access hpa
       where hpa.email = lower(btrim(new.email))
         and hpa.status = 'paid'
         and hpa.product_id is not null
         and o.user_id = new.id
         and o.product_id = hpa.product_id
         and o.status <> 'paid'
         and o.provider is distinct from 'hotmart';

      insert into public.orders (
        user_id,
        product_id,
        status,
        provider,
        provider_payment_intent_id,
        amount_cents,
        buyer_email
      )
      select
        new.id,
        hpa.product_id,
        'paid',
        'hotmart',
        hpa.provider_payment_intent_id,
        hpa.amount_cents,
        lower(btrim(new.email))
      from public.hotmart_pending_access hpa
      where hpa.email = lower(btrim(new.email))
        and hpa.status = 'paid'
        and hpa.product_id is not null
        and not exists (
          select 1 from public.orders o
          where o.user_id = new.id
            and o.product_id = hpa.product_id
            and o.status = 'paid'
        );
    exception when others then
      raise warning 'claim_hotmart_pending_access orders falhou: %', sqlerrm;
    end;

    begin
      update public.service_orders so
         set status = 'paid',
             provider = 'hotmart',
             provider_payment_intent_id = hpa.provider_payment_intent_id,
             amount_cents = hpa.amount_cents,
             buyer_email = lower(btrim(new.email)),
             updated_at = now()
        from public.hotmart_pending_access hpa
       where hpa.email = lower(btrim(new.email))
         and hpa.status = 'paid'
         and hpa.service_id is not null
         and so.user_id = new.id
         and so.service_id = hpa.service_id
         and so.status <> 'paid'
         and so.provider is distinct from 'hotmart';

      insert into public.service_orders (
        user_id,
        service_id,
        status,
        provider,
        provider_payment_intent_id,
        amount_cents,
        buyer_email
      )
      select
        new.id,
        hpa.service_id,
        'paid',
        'hotmart',
        hpa.provider_payment_intent_id,
        hpa.amount_cents,
        lower(btrim(new.email))
      from public.hotmart_pending_access hpa
      where hpa.email = lower(btrim(new.email))
        and hpa.status = 'paid'
        and hpa.service_id is not null
        and not exists (
          select 1 from public.service_orders so
          where so.user_id = new.id
            and so.service_id = hpa.service_id
            and so.status = 'paid'
        );
    exception when others then
      raise warning 'claim_hotmart_pending_access service_orders falhou: %', sqlerrm;
    end;

    begin
      delete from public.hotmart_pending_access
      where email = lower(btrim(new.email));
    exception when others then
      raise warning 'claim_hotmart_pending_access cleanup falhou: %', sqlerrm;
    end;
  end if;
  return new;
end;
$$;

drop trigger if exists hotmart_claim_pending_access on auth.users;
create trigger hotmart_claim_pending_access
  after insert or update of email on auth.users
  for each row execute function public.claim_hotmart_pending_access();

-- 7) Permite a linha provider = 'hotmart' em payment_settings
alter table public.payment_settings drop constraint if exists payment_settings_provider_check;
alter table public.payment_settings
  add constraint payment_settings_provider_check
  check (provider in ('mercadopago', 'hotmart'));

insert into public.payment_settings (provider, enabled)
values ('hotmart', false)
on conflict (provider) do nothing;

notify pgrst, 'reload schema';

commit;
