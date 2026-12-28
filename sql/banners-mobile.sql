-- Adiciona imagem específica para celular (mobile) aos banners.
-- Rode este script no SQL Editor do Lovable/Supabase.
-- Idempotente: pode ser executado mais de uma vez sem erro.

alter table public.banners add column if not exists mobile_image_url text;

alter table public.banners drop constraint if exists banners_mobile_image_url_size;
alter table public.banners add constraint banners_mobile_image_url_size
  check (mobile_image_url is null or char_length(mobile_image_url) between 1 and 500);

alter table public.banners drop constraint if exists banners_has_media;
alter table public.banners add constraint banners_has_media
  check (image_url is not null or mobile_image_url is not null or video_url is not null);

drop policy if exists "Capas de banners" on storage.objects;
create policy "Capas de banners" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'capas'
    and (
      public.has_role(auth.uid(), 'admin')
      or exists (
        select 1
        from public.banners b
        where b.active
          and (
            b.image_url = storage.objects.name
            or b.mobile_image_url = storage.objects.name
            or b.image_url like '%/' || storage.objects.name
            or b.mobile_image_url like '%/' || storage.objects.name
          )
      )
    )
  );
