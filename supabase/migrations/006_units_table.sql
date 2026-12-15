-- 006_units_table.sql
-- Tabel master satuan (units) untuk konstruksi & infrastruktur + seed data

CREATE TABLE IF NOT EXISTS public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.units TO authenticated;

DROP POLICY IF EXISTS "Authenticated read units" ON public.units;
CREATE POLICY "Authenticated read units"
ON public.units FOR SELECT TO authenticated USING (true);

INSERT INTO public.units (code, name, category) VALUES
  -- Panjang
  ('mm', 'Milimeter', 'Panjang'),
  ('cm', 'Sentimeter', 'Panjang'),
  ('m', 'Meter', 'Panjang'),
  ('km', 'Kilometer', 'Panjang'),
  -- Luas & Volume
  ('m2', 'Meter Persegi (m²)', 'Luas'),
  ('m3', 'Meter Kubik (m³)', 'Volume'),
  ('liter', 'Liter', 'Volume'),
  -- Berat
  ('gram', 'Gram', 'Berat'),
  ('kg', 'Kilogram', 'Berat'),
  ('ton', 'Ton', 'Berat'),
  -- Kemasan & Material Infrastruktur
  ('sak', 'Sak / Kantong', 'Kemasan'),
  ('pack', 'Pack', 'Kemasan'),
  ('dus', 'Dus / Box', 'Kemasan'),
  ('kaleng', 'Kaleng / Pail', 'Kemasan'),
  ('roll', 'Roll / Gulung', 'Kemasan'),
  ('batang', 'Batang', 'Material'),
  ('lembar', 'Lembar', 'Material'),
  ('buah', 'Buah / Pcs', 'Material'),
  ('unit', 'Unit', 'Material'),
  ('set', 'Set', 'Material'),
  ('titik', 'Titik', 'Pekerjaan'),
  ('rit', 'Rit / Truk', 'Angkutan'),
  -- Jasa & Waktu
  ('ls', 'Lump Sum (Ls)', 'Jasa'),
  ('paket', 'Paket', 'Jasa'),
  ('hari', 'Hari Kerja', 'Waktu'),
  ('jam', 'Jam Kerja', 'Waktu')
ON CONFLICT (code) DO NOTHING;
