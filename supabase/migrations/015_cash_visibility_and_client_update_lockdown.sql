-- 015_cash_visibility_and_client_update_lockdown.sql
-- Hardening pasca-audit:
-- 1. payments_select: mandor assigned boleh membaca payments proyeknya
--    (untuk rekonsiliasi kas di aplikasi mandor).
-- 2. Hapus jalur UPDATE langsung client pada projects & quotations.
--    Persetujuan RAB & perpindahan status kini HANYA lewat RPC SECURITY DEFINER
--    (rpc_approve_quotation) — sebelumnya client bisa mengubah kolom apa pun
--    (total_amount, admin_approved, mandor_id, dst).
-- 3. Perketat quotations_select: migrasi 009 membuka SELECT USING (true) untuk
--    semua user login — bocor harga RAB semua proyek. Sekarang hanya peserta
--    proyek (client pemilik, mandor/surveyor assigned, admin).

-- ==========================================
-- 1. MANDOR BISA BACA PAYMENTS PROYEKNYA
-- ==========================================
DROP POLICY IF EXISTS "payments_select" ON public.payments;
CREATE POLICY "payments_select" ON public.payments FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      private.is_active_admin()
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id AND p.client_id = (SELECT auth.uid())
      )
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id AND p.mandor_id = (SELECT auth.uid())
      )
    )
  );

-- ==========================================
-- 2. CABUT UPDATE LANGSUNG CLIENT
-- ==========================================
-- Client approve RAB → rpc_approve_quotation (SECURITY DEFINER, bypass RLS).
-- Tidak ada flow client lain yang butuh UPDATE projects/quotations langsung.
DROP POLICY IF EXISTS "Client update own project status" ON public.projects;
DROP POLICY IF EXISTS "Client update quotations for own project" ON public.quotations;

-- ==========================================
-- 3. PERKETAT QUOTATIONS SELECT
-- ==========================================
DROP POLICY IF EXISTS "quotations_select" ON public.quotations;
DROP POLICY IF EXISTS "Authenticated read quotations" ON public.quotations;

CREATE POLICY "quotations_select_participants" ON public.quotations FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      private.is_active_admin()
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id
          AND (
            p.client_id = (SELECT auth.uid())
            OR p.mandor_id = (SELECT auth.uid())
            OR p.surveyor_id = (SELECT auth.uid())
          )
      )
    )
  );
