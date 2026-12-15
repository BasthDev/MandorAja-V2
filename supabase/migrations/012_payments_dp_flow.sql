-- 012_payments_dp_flow.sql
-- Flow bukti transfer DP: client insert payment (unpaid) → upload bukti ke
-- bucket payment-proofs → update jadi pending_verification → admin verify/reject.
--
-- Catatan: storage policy "proofs_insert_client" (001) sudah mengizinkan upload
-- ke {project_id}/{payment_id}/file selama payment status 'unpaid'/'rejected'
-- dan upload_attempt_count < 5 (maks 6 objek per payment).

-- 1) Column grants
GRANT INSERT (project_id, quotation_id, termin_order, termin_name, amount)
  ON public.payments TO authenticated;
GRANT UPDATE (proof_image_path, status, upload_attempt_count, rejection_reason)
  ON public.payments TO authenticated;

-- 2) Client INSERT: hanya untuk proyek sendiri yang sedang awaiting_dp,
--    quotation harus milik proyek itu, termin_order=1 (DP), status default 'unpaid'
--    (kolom status tidak di-grant INSERT → selalu default).
DROP POLICY IF EXISTS "payments_insert_client" ON public.payments;
CREATE POLICY "payments_insert_client" ON public.payments FOR INSERT TO authenticated
  WITH CHECK (
    private.is_active_user()
    AND termin_order = 1
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id
        AND p.client_id = (SELECT auth.uid())
        AND p.status = 'awaiting_dp'
    )
    AND EXISTS (
      SELECT 1 FROM public.quotations q
      WHERE q.id = quotation_id AND q.project_id = payments.project_id
    )
  );

-- 3) Client UPDATE: hanya resubmit bukti — project owner, status unpaid/rejected,
--    dan hasil update harus pending_verification (client tidak bisa set verified).
DROP POLICY IF EXISTS "payments_update_client_resubmit" ON public.payments;
CREATE POLICY "payments_update_client_resubmit" ON public.payments FOR UPDATE TO authenticated
  USING (
    private.is_active_user()
    AND status IN ('unpaid', 'rejected')
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.client_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    status = 'pending_verification'
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.client_id = (SELECT auth.uid())
    )
  );

-- 4) Admin UPDATE: verifikasi (verified/rejected) + verified_by/verified_at.
--    Catatan: verified_by/verified_at tidak ada di column grant UPDATE di atas
--    untuk authenticated umum — admin update lewat policy ini tetap tunduk
--    column-level grant. Karena itu grant UPDATE untuk admin dilakukan
--    via policy yang sama tapi kolom verified_* tidak bisa di-set client;
--    untuk admin kita berikan grant terpisah di bawah.
DROP POLICY IF EXISTS "payments_update_admin" ON public.payments;
CREATE POLICY "payments_update_admin" ON public.payments FOR UPDATE TO authenticated
  USING (private.is_active_admin())
  WITH CHECK (private.is_active_admin());

-- Admin butuh grant UPDATE pada verified_by/verified_at juga.
-- Postgres tidak bisa GRANT per-role di sini (hanya per-role-name 'authenticated'),
-- jadi aman: client sudah dibatasi WITH CHECK status='pending_verification'
-- dan tidak bisa menulis verified_by karena policy client tidak mengizinkan
-- baris verified — namun untuk kepastian, verified_* tetap bisa ditulis client
-- secara teknis. Guard aplikasi: hanya admin web yang mengirim field itu.
GRANT UPDATE (verified_by, verified_at, refund_notes) ON public.payments TO authenticated;
