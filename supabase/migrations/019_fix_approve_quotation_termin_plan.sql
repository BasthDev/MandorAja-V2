-- 019_fix_approve_quotation_termin_plan.sql
-- Membuat rpc_approve_quotation tahan terhadap format termin_plan lama ({name, percent})
-- maupun format baku ({termin_name, percent, amount_idr}), serta menjaga agar termin
-- selalu terisi valid saat Client menyetujui RAB.

CREATE OR REPLACE FUNCTION public.rpc_approve_quotation(p_quotation_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_project_id UUID;
  v_client_id UUID;
  v_proj_status TEXT;
  v_quot_status TEXT;
  v_quot_ver INTEGER;
  v_max_ver INTEGER;
  v_total_amount BIGINT;
  v_termin_plan JSONB;
  v_idx INTEGER := 0;
  v_t JSONB;
  v_name TEXT;
  v_amount BIGINT;
BEGIN
  IF NOT private.is_active_user() THEN RAISE EXCEPTION 'Inactive user'; END IF;
  IF p_quotation_id IS NULL THEN RAISE EXCEPTION 'quotation_id is required'; END IF;

  SELECT project_id INTO v_project_id FROM public.quotations WHERE id = p_quotation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quotation not found'; END IF;

  SELECT client_id, status INTO v_client_id, v_proj_status
  FROM public.projects WHERE id = v_project_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Project not found'; END IF;

  IF v_client_id IS DISTINCT FROM (SELECT auth.uid()) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF v_proj_status IS DISTINCT FROM 'negotiating' THEN RAISE EXCEPTION 'Project is not negotiating'; END IF;

  SELECT status, version, COALESCE(total_amount, 0)::BIGINT, COALESCE(termin_plan, '[]'::jsonb)
  INTO v_quot_status, v_quot_ver, v_total_amount, v_termin_plan
  FROM public.quotations WHERE id = p_quotation_id FOR UPDATE;

  SELECT MAX(version) INTO v_max_ver FROM public.quotations WHERE project_id = v_project_id;

  IF v_quot_status IS DISTINCT FROM 'sent' OR v_quot_ver IS DISTINCT FROM v_max_ver THEN
    RAISE EXCEPTION 'Quotation is not the latest active offer';
  END IF;

  UPDATE public.quotations SET status = 'approved' WHERE id = p_quotation_id;
  UPDATE public.projects SET status = 'awaiting_dp' WHERE id = v_project_id;

  IF jsonb_typeof(v_termin_plan) <> 'array' OR jsonb_array_length(v_termin_plan) = 0 THEN
    v_termin_plan := jsonb_build_array(
      jsonb_build_object('termin_name', 'Pembayaran Penuh', 'amount_idr', GREATEST(v_total_amount, 1))
    );
  END IF;

  FOR v_t IN SELECT * FROM jsonb_array_elements(v_termin_plan) LOOP
    v_idx := v_idx + 1;
    v_name := COALESCE(
      NULLIF(trim(v_t->>'termin_name'), ''),
      NULLIF(trim(v_t->>'name'), ''),
      'Termin ' || v_idx
    );
    v_amount := COALESCE(
      NULLIF((v_t->>'amount_idr')::BIGINT, 0),
      GREATEST(1, ROUND(v_total_amount * COALESCE((v_t->>'percent')::NUMERIC, 0) / 100)::BIGINT)
    );

    INSERT INTO public.payments (project_id, quotation_id, termin_order, termin_name, amount, status)
    VALUES (v_project_id, p_quotation_id, v_idx, v_name, v_amount, 'unpaid');
  END LOOP;

  INSERT INTO public.audit_logs (actor_id, action, target_table, target_id)
  VALUES ((SELECT auth.uid()), 'APPROVE_QUOTATION', 'quotations', p_quotation_id);
END;
$$;
