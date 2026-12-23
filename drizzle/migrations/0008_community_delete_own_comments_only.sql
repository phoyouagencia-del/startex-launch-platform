DROP POLICY "Excluir próprias mensagens ou moderar" ON public.community_messages;
CREATE POLICY "Excluir somente próprias mensagens" ON public.community_messages FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
ALTER TABLE public.community_messages DROP CONSTRAINT community_messages_parent_id_fkey;
ALTER TABLE public.community_messages ADD CONSTRAINT community_messages_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.community_messages(id) ON DELETE SET NULL;