-- ============================================================
-- CLEAN TEST DATA — MandorAja Supabase
-- Menghapus SEMUA data project & aktivitas, MENYISAKAN:
--   - auth.users (akun user)
--   - public.profiles (data profil user)
--   - public.units (master satuan: unit, m, m2, m3, dst)
--   - public.app_settings (konfigurasi)
--
-- Jalankan di: Supabase Dashboard > SQL Editor > New query > Run
-- ============================================================

BEGIN;

-- 1. Storage TIDAK bisa dihapus via SQL (Supabase blokir).
--    Hapus manual di Dashboard > Storage > bucket:
--      project-photos, payment-proofs, expense-receipts
--    (bucket 'avatars' jangan dihapus — foto profil user)
--    Atau beri saya SUPABASE_SERVICE_ROLE_KEY, nanti saya hapus via API.

-- 2. Tabel anak (children) dulu, baru induk
DELETE FROM public.chat_messages;
DELETE FROM public.daily_logs;
DELETE FROM public.project_logs;
DELETE FROM public.payments;
DELETE FROM public.project_expenses;
DELETE FROM public.quotations;
DELETE FROM public.rab_items;
DELETE FROM public.survey_reports;
DELETE FROM public.push_tokens;
DELETE FROM public.projects;
DELETE FROM public.audit_logs;

COMMIT;

-- Verifikasi: semua harus 0
SELECT 'projects' AS t, count(*) FROM public.projects
UNION ALL SELECT 'survey_reports', count(*) FROM public.survey_reports
UNION ALL SELECT 'quotations', count(*) FROM public.quotations
UNION ALL SELECT 'payments', count(*) FROM public.payments
UNION ALL SELECT 'project_logs', count(*) FROM public.project_logs
UNION ALL SELECT 'daily_logs', count(*) FROM public.daily_logs
UNION ALL SELECT 'chat_messages', count(*) FROM public.chat_messages
UNION ALL SELECT 'project_expenses', count(*) FROM public.project_expenses
UNION ALL SELECT 'rab_items', count(*) FROM public.rab_items
UNION ALL SELECT 'units (harus tetap ada)', count(*) FROM public.units
UNION ALL SELECT 'profiles (harus tetap ada)', count(*) FROM public.profiles;
