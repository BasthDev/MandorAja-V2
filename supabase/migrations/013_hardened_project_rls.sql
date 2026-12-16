-- 013_hardened_project_rls.sql
-- Memperketat RLS agar setiap user hanya dapat mengakses data proyek miliknya (atau Admin)

-- Helper check keanggotaan proyek
CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id
      AND (
        p.client_id = auth.uid()
        OR p.mandor_id = auth.uid()
        OR p.surveyor_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.profiles pr
          WHERE pr.id = auth.uid() AND pr.role = 'admin'
        )
      )
  );
$$;

-- Hardened chat_messages
DROP POLICY IF EXISTS "Project members read chat_messages" ON public.chat_messages;
CREATE POLICY "Project members read chat_messages"
ON public.chat_messages FOR SELECT TO authenticated
USING (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Project members insert chat_messages" ON public.chat_messages;
CREATE POLICY "Project members insert chat_messages"
ON public.chat_messages FOR INSERT TO authenticated
WITH CHECK (sender_id = auth.uid() AND public.is_project_member(project_id));

-- Hardened daily_logs
DROP POLICY IF EXISTS "Authenticated read daily_logs" ON public.daily_logs;
CREATE POLICY "Project members read daily_logs"
ON public.daily_logs FOR SELECT TO authenticated
USING (public.is_project_member(project_id));

-- Hardened rab_items
DROP POLICY IF EXISTS "Authenticated read rab_items" ON public.rab_items;
CREATE POLICY "Project members read rab_items"
ON public.rab_items FOR SELECT TO authenticated
USING (public.is_project_member(project_id));

-- Hardened quotations
DROP POLICY IF EXISTS "Authenticated read quotations" ON public.quotations;
CREATE POLICY "Project members read quotations"
ON public.quotations FOR SELECT TO authenticated
USING (public.is_project_member(project_id));
