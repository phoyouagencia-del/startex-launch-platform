-- Libera a leitura das thumbnails das aulas gravadas publicadas no bucket 'capas'.
-- Rode este script no SQL Editor do Lovable/Supabase.
-- Idempotente: pode ser executado mais de uma vez sem erro.

drop policy if exists "Capas leitura de aulas gravadas" on storage.objects;
create policy "Capas leitura de aulas gravadas" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'capas'
    and exists (
      select 1 from public.recorded_lessons rl
      where rl.published and rl.thumbnail_url = storage.objects.name
    )
  );
