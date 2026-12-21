ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS video_url text;
CREATE POLICY "Banner videos admin" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'banner-videos' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'banner-videos' AND public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Banner videos leitura" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'banner-videos' AND EXISTS (SELECT 1 FROM public.banners b WHERE b.active AND b.video_url = objects.name));