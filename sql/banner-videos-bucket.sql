-- Garante o bucket 'banner-videos' com limite de 2 GB e formatos aceitos pela UI.
-- Rode este script no SQL Editor do Lovable/Supabase.
-- Idempotente: pode ser executado mais de uma vez sem erro.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'banner-videos',
  'banner-videos',
  false,
  2147483648,
  array['video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  file_size_limit = 2147483648,
  allowed_mime_types = array['video/mp4', 'video/webm', 'video/quicktime'];

drop policy if exists "Banner videos admin" on storage.objects;
create policy "Banner videos admin" on storage.objects for all to authenticated
  using (bucket_id = 'banner-videos' and public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (bucket_id = 'banner-videos' and public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists "Banner videos leitura assinantes" on storage.objects;
create policy "Banner videos leitura assinantes" on storage.objects for select to authenticated
  using (
    bucket_id = 'banner-videos'
    and public.has_active_access(auth.uid())
    and exists (select 1 from public.banners b where b.active and b.video_url = storage.objects.name)
  );
