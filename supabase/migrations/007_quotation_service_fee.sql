-- 007_quotation_service_fee.sql
-- Menambahkan kolom biaya jasa/profit (percentage atau flat) & approval admin pada quotations

ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS base_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fee_type text NOT NULL DEFAULT 'percentage',
  ADD COLUMN IF NOT EXISTS fee_value numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS service_fee numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS admin_approved boolean NOT NULL DEFAULT false;

-- Izinkan admin membaca & mengupdate quotations
DROP POLICY IF EXISTS "Admin full access quotations" ON public.quotations;
CREATE POLICY "Admin full access quotations"
ON public.quotations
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
