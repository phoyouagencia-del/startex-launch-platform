DROP POLICY IF EXISTS "Ver cards do marketplace" ON public.service_cards;
CREATE POLICY "Ver cards do marketplace" ON public.service_cards
FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_active_access((select auth.uid())))
  OR (select public.has_role((select auth.uid()), 'admin'::app_role))
);