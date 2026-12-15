-- 009_mandor_insert_quotations.sql
-- Mengizinkan Mandor untuk INSERT & SELECT pada tabel quotations saat mengirim RAB

DROP POLICY IF EXISTS "Mandor insert quotations" ON public.quotations;
CREATE POLICY "Mandor insert quotations"
ON public.quotations
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role IN ('mandor', 'admin')
  )
);

DROP POLICY IF EXISTS "Authenticated read quotations" ON public.quotations;
CREATE POLICY "Authenticated read quotations"
ON public.quotations
FOR SELECT
TO authenticated
USING (true);
