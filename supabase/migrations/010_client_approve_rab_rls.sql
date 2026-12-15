-- 010_client_approve_rab_rls.sql
-- Mengizinkan Client menyetujui RAB (update quotations & projects milik sendiri)

DROP POLICY IF EXISTS "Client update own project status" ON public.projects;
CREATE POLICY "Client update own project status"
ON public.projects
FOR UPDATE
TO authenticated
USING (client_id = auth.uid())
WITH CHECK (client_id = auth.uid());

DROP POLICY IF EXISTS "Client update quotations for own project" ON public.quotations;
CREATE POLICY "Client update quotations for own project"
ON public.quotations
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects
    WHERE projects.id = quotations.project_id AND projects.client_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.projects
    WHERE projects.id = quotations.project_id AND projects.client_id = auth.uid()
  )
);
