-- 008_rab_wbs_and_material_labor.sql
-- Menambahkan WBS Divisi, Spesifikasi Singkat, Pemisahan Material/Upah/Borongan, dan Bobot (%) pada rab_items

ALTER TABLE public.rab_items
  ADD COLUMN IF NOT EXISTS division text,
  ADD COLUMN IF NOT EXISTS spec text,
  ADD COLUMN IF NOT EXISTS cost_type text NOT NULL DEFAULT 'borongan',
  ADD COLUMN IF NOT EXISTS weight_percent numeric NOT NULL DEFAULT 0;
