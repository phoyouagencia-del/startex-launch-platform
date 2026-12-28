-- 4MEI — Busca de empreendedores na Comunidade (profissão e área de atuação)
-- Rode no SQL Editor DEPOIS de sql/comunidade.sql. Idempotente.

begin;

alter table public.profiles add column if not exists profissao text not null default '';
alter table public.profiles add column if not exists area_atuacao text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_profissao_size'
  ) then
    alter table public.profiles
      add constraint profiles_profissao_size check (char_length(profissao) <= 120);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_area_atuacao_size'
  ) then
    alter table public.profiles
      add constraint profiles_area_atuacao_size check (char_length(area_atuacao) <= 200);
  end if;
end $$;

revoke update on public.profiles from authenticated;
grant update (nome, telefone, avatar_url, cidade, estado, profissao, area_atuacao)
  on public.profiles to authenticated;

create or replace view public.community_profiles as
select
  p.id,
  coalesce(p.nome, '') as nome,
  nullif(p.avatar_url, '') as avatar_url,
  coalesce(p.cidade, '') as cidade,
  coalesce(p.estado, '') as estado,
  coalesce(p.profissao, '') as profissao,
  coalesce(p.area_atuacao, '') as area_atuacao
from public.profiles p;

revoke all on public.community_profiles from public;
revoke all on public.community_profiles from anon;
grant select on public.community_profiles to authenticated;
grant select on public.community_profiles to service_role;

commit;
