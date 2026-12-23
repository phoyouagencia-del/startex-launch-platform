DROP POLICY IF EXISTS "Capas leitura de aulas gravadas" ON storage.objects;

CREATE POLICY "Capas leitura de aulas gravadas"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'capas'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR (
      public.has_active_access(auth.uid())
      AND EXISTS (
        SELECT 1
        FROM public.recorded_lessons rl
        JOIN public.recorded_tracks rt ON rt.id = rl.track_id
        WHERE rl.published
          AND rt.published
          AND rl.thumbnail_url = storage.objects.name
      )
    )
  )
);