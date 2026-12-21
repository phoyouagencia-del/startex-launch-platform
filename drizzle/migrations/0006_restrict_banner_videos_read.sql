DROP POLICY IF EXISTS "Banner videos leitura" ON storage.objects;
CREATE POLICY "Banner videos leitura assinantes" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'banner-videos' AND public.has_active_access(auth.uid()) AND EXISTS (SELECT 1 FROM public.banners b WHERE b.active AND b.video_url = objects.name));