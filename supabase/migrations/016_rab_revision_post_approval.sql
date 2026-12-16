-- 016_rab_revision_post_approval.sql
-- 1) State machine: izinkan awaiting_dp -> negotiating agar klien bisa minta
--    revisi RAB SETELAH approve (sebelumnya hanya bisa revisi saat negotiating).
-- 2) rpc_request_revision diperluas: dua fase —
--    a) negotiating + quotation 'sent'  → revisi sebelum approve (perilaku lama)
--    b) awaiting_dp + quotation 'approved' (versi terbaru) → quotation jadi
--       'revision_requested', payments belum terverifikasi di-cancel, project
--       kembali 'negotiating' agar mandor buat versi baru.

-- ==========================================
-- 1. STATE MACHINE: awaiting_dp -> negotiating
-- ==========================================
CREATE OR REPLACE FUNCTION private.enforce_project_state_machine()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.status = NEW.status THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  IF OLD.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Project in final status (%) cannot transition to %', OLD.status, NEW.status;
  END IF;

  IF NOT (
    (OLD.status = 'pending_survey' AND NEW.status IN ('negotiating', 'cancelled')) OR
    (OLD.status = 'negotiating' AND NEW.status IN ('awaiting_dp', 'cancelled')) OR
    (OLD.status = 'awaiting_dp' AND NEW.status IN ('in_progress', 'negotiating', 'cancelled')) OR
    (OLD.status = 'in_progress' AND NEW.status IN ('completed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'Invalid project status transition from % to %', OLD.status, NEW.status;
  END IF;

  IF NEW.status = 'in_progress' AND NEW.mandor_id IS NULL THEN
    RAISE EXCEPTION 'Cannot transition to in_progress without an assigned mandor_id';
  END IF;

  IF NEW.status = 'completed' THEN
    NEW.completed_at := now();
    NEW.warranty_end_date := now() + INTERVAL '90 days';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ==========================================
-- 2. RPC REQUEST REVISION (dua fase)
-- ==========================================
CREATE OR REPLACE FUNCTION public.rpc_request_revision(p_quotation_id UUID, p_notes TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_project_id UUID;
  v_client_id UUID;
  v_proj_status TEXT;
  v_quot_status TEXT;
  v_quot_ver INTEGER;
  v_max_ver INTEGER;
BEGIN
  IF NOT private.is_active_user() THEN RAISE EXCEPTION 'Inactive user'; END IF;
  IF p_quotation_id IS NULL OR char_length(trim(COALESCE(p_notes, ''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Invalid quotation_id or revision notes';
  END IF;

  SELECT project_id INTO v_project_id FROM public.quotations WHERE id = p_quotation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quotation not found'; END IF;

  SELECT client_id, status INTO v_client_id, v_proj_status
  FROM public.projects WHERE id = v_project_id FOR UPDATE;
  IF NOT FOUND OR v_client_id IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Cannot request revision';
  END IF;

  SELECT status, version INTO v_quot_status, v_quot_ver
  FROM public.quotations WHERE id = p_quotation_id FOR UPDATE;
  SELECT MAX(version) INTO v_max_ver FROM public.quotations WHERE project_id = v_project_id;
  IF v_quot_ver IS DISTINCT FROM v_max_ver THEN
    RAISE EXCEPTION 'Hanya penawaran versi terbaru yang bisa direvisi';
  END IF;

  IF v_proj_status = 'negotiating' AND v_quot_status = 'sent' THEN
    -- Fase 1: revisi sebelum approve — cukup tandai quotation.
    UPDATE public.quotations
      SET status = 'revision_requested', revision_notes = trim(p_notes)
      WHERE id = p_quotation_id;
  ELSIF v_proj_status = 'awaiting_dp' AND v_quot_status = 'approved' THEN
    -- Fase 2: revisi setelah approve — batalkan pembayaran yang belum
    -- terverifikasi, kembalikan project ke negotiating.
    UPDATE public.quotations
      SET status = 'revision_requested', revision_notes = trim(p_notes)
      WHERE id = p_quotation_id;

    UPDATE public.payments
      SET status = 'cancelled'
      WHERE quotation_id = p_quotation_id
        AND status IN ('unpaid', 'pending_verification', 'rejected');

    UPDATE public.projects SET status = 'negotiating' WHERE id = v_project_id;
  ELSE
    RAISE EXCEPTION 'Cannot request revision pada status saat ini';
  END IF;

  INSERT INTO public.chat_messages (project_id, sender_id, message_type, content)
  VALUES (v_project_id, (SELECT auth.uid()), 'text', 'Permintaan Revisi RAB: ' || trim(p_notes));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rpc_request_revision(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_request_revision(UUID, TEXT) TO authenticated;

-- ==========================================
-- 3. PERKETAT RESUBMIT BUKTI TERMIN
--    Termin 1 (DP) hanya saat awaiting_dp; termin >=2 saat in_progress/completed.
-- ==========================================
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
      WHERE p.id = project_id
        AND p.client_id = (SELECT auth.uid())
        AND (
          (termin_order = 1 AND p.status = 'awaiting_dp')
          OR (termin_order >= 2 AND p.status IN ('in_progress', 'completed'))
        )
    )
  );
