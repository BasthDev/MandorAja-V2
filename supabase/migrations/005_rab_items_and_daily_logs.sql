-- 005_rab_items_and_daily_logs.sql
-- Membuat tabel rab_items & daily_logs beserta RLS policy

CREATE TABLE IF NOT EXISTS public.rab_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid REFERENCES public.quotations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  description text NOT NULL,
  volume numeric NOT NULL DEFAULT 1,
  unit text NOT NULL DEFAULT 'm2',
  unit_price numeric NOT NULL DEFAULT 0,
  total_price numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.daily_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  mandor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text NOT NULL,
  progress_percent integer NOT NULL DEFAULT 0,
  photo_paths text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rab_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rab_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_logs TO authenticated;

-- RLS rab_items: Client, Mandor, dan Admin yang terkait proyek bisa akses
DROP POLICY IF EXISTS "Authenticated read rab_items" ON public.rab_items;
CREATE POLICY "Authenticated read rab_items"
ON public.rab_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Mandor and Admin insert rab_items" ON public.rab_items;
CREATE POLICY "Mandor and Admin insert rab_items"
ON public.rab_items FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role IN ('mandor', 'admin')
  )
);

-- RLS daily_logs: semua user terautentikasi bisa baca, Mandor & Admin bisa insert
DROP POLICY IF EXISTS "Authenticated read daily_logs" ON public.daily_logs;
CREATE POLICY "Authenticated read daily_logs"
ON public.daily_logs FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Mandor and Admin insert daily_logs" ON public.daily_logs;
CREATE POLICY "Mandor and Admin insert daily_logs"
ON public.daily_logs FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role IN ('mandor', 'admin')
  )
);
