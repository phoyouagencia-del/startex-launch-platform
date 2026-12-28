-- Libera a leitura das thumbnails das aulas gravadas publicadas no bucket 'capas'.
-- Substitui a política restritiva que exigia assinatura ativa (migrations 0009/0010),
-- alinhando o acesso à capa com o acesso à aula gravada publicada.
-- Rode este script no SQL Editor do Lovable/Supabase.
-- Idempotente: pode ser executado mais de uma vez sem erro.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capas',
  'capas',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
on conflict (id) do update set
  file_size_limit = greatest(coalesce(storage.buckets.file_size_limit, 0), 10485760),
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

drop policy if exists "Capas leitura de aulas gravadas" on storage.objects;

create policy "Capas leitura de aulas gravadas" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'capas'
    and (
      public.has_role(auth.uid(), 'admin')
      or exists (
        select 1
        from public.recorded_lessons rl
        join public.recorded_tracks rt on rt.id = rl.track_id
        where rl.published
          and rt.published
          and rl.thumbnail_url is not null
          and (
            rl.thumbnail_url = storage.objects.name
            or rl.thumbnail_url = 'capas/' || storage.objects.name
            or rl.thumbnail_url like '%/' || storage.objects.name
            or rl.thumbnail_url like '%/' || storage.objects.name || '?%'
          )
      )
    )
  );
