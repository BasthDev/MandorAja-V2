-- 004_admin_and_mandor_rls.sql
-- Pastikan role authenticated memiliki akses dasar & RLS policy untuk Admin & Mandor

GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.quotations TO authenticated;

-- Admin: akses penuh ke projects
DROP POLICY IF EXISTS "Admin full access projects" ON public.projects;
CREATE POLICY "Admin full access projects"
ON public.projects
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- Mandor: lihat proyek pending_survey atau yang ditugaskan kepadanya, dan update proyeknya
DROP POLICY IF EXISTS "Mandor read assigned or pending projects" ON public.projects;
CREATE POLICY "Mandor read assigned or pending projects"
ON public.projects
FOR SELECT
TO authenticated
USING (
  status = 'pending_survey'
  OR mandor_id = auth.uid()
  OR surveyor_id = auth.uid()
);

DROP POLICY IF EXISTS "Mandor update assigned or claim pending projects" ON public.projects;
CREATE POLICY "Mandor update assigned or claim pending projects"
ON public.projects
FOR UPDATE
TO authenticated
USING (
  status = 'pending_survey'
  OR mandor_id = auth.uid()
)
WITH CHECK (
  mandor_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'mandor'
  )
);
