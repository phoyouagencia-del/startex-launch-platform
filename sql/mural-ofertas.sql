-- Ousados — Mural de ofertas
-- Rodar no SQL Editor do Supabase/Lovable. Idempotente.
-- Cada membro pode publicar quantas ofertas quiser (sem limite por usuário).

create table if not exists public.mural_ofertas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nome text not null default '',
  profissao text not null default '',
  descricao text not null default '',
  whatsapp text not null default '',
  avatar_url text,
  imagem_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mural_ofertas_nome_size check (char_length(nome) <= 120),
  constraint mural_ofertas_profissao_size check (char_length(profissao) <= 120),
  constraint mural_ofertas_descricao_size check (char_length(descricao) <= 2000)
);

create index if not exists mural_ofertas_created_idx on public.mural_ofertas (created_at desc);
create index if not exists mural_ofertas_user_idx on public.mural_ofertas (user_id);

drop trigger if exists mural_ofertas_touch on public.mural_ofertas;
create trigger mural_ofertas_touch
  before update on public.mural_ofertas
  for each row execute function public.touch_updated_at();

alter table public.mural_ofertas enable row level security;

-- Todo membro autenticado vê o mural.
drop policy if exists "Mural visivel para membros" on public.mural_ofertas;
create policy "Mural visivel para membros" on public.mural_ofertas
  for select to authenticated
  using (true);

-- Cada membro publica as próprias ofertas (sem limite de quantidade).
drop policy if exists "Membros criam ofertas" on public.mural_ofertas;
create policy "Membros criam ofertas" on public.mural_ofertas
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Membros editam ofertas" on public.mural_ofertas;
create policy "Membros editam ofertas" on public.mural_ofertas
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Membros removem ofertas" on public.mural_ofertas;
create policy "Membros removem ofertas" on public.mural_ofertas
  for delete to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.mural_ofertas to authenticated;
grant all on public.mural_ofertas to service_role;

-- As imagens (foto do usuário e imagem da oferta) são enviadas para o bucket
-- 'avatars', no caminho "<user_id>/mural/...". Esse bucket já é usado pelo
-- marketplace; garanta que ele seja público para leitura e que o membro possa
-- escrever dentro da própria pasta.
