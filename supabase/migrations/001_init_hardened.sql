-- =========================================================================
-- MandorAja Production-Hardened System Blueprint (v5.0)
-- Paste & Run this entire script in Supabase Dashboard -> SQL Editor
-- =========================================================================

-- ==========================================
-- 0. SCHEMA PRIVAT & DEFAULT PRIVILEGES
-- ==========================================
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

CREATE SEQUENCE IF NOT EXISTS private.deleted_phone_seq START 100000001;

-- ==========================================
-- 1. TABEL PROFILES & TRIGGERS
-- ==========================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 100),
  phone TEXT UNIQUE NOT NULL CHECK (phone ~ '^62[0-9]{8,13}$'),
  role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'mandor', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role TEXT;
  v_name TEXT;
  v_phone TEXT;
BEGIN
  v_role := COALESCE(NEW.raw_app_meta_data->>'role', 'client');
  IF v_role NOT IN ('client', 'mandor', 'admin') THEN
    v_role := 'client';
  END IF;

  v_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), 'Pengguna MandorAja');
  v_phone := COALESCE(NULLIF(trim(NEW.phone), ''), NULLIF(trim(NEW.raw_user_meta_data->>'phone'), ''));

  IF v_phone IS NULL THEN
    RAISE EXCEPTION 'Phone number is required during user creation';
  END IF;

  INSERT INTO public.profiles (id, full_name, phone, role, is_active)
  VALUES (NEW.id, left(v_name, 100), v_phone, v_role, true);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

CREATE OR REPLACE FUNCTION private.handle_user_phone_updated()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.phone IS DISTINCT FROM OLD.phone AND NEW.phone IS NOT NULL THEN
    UPDATE public.profiles
    SET phone = NEW.phone, updated_at = now()
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE OF phone ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_user_phone_updated();

CREATE OR REPLACE FUNCTION private.protect_profile_privileges()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF COALESCE(auth.jwt()->>'role', '') = 'authenticated' THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Forbidden: role and is_active cannot be modified by authenticated JWT';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileges ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.protect_profile_privileges();

-- ==========================================
-- 2. TABEL APP_SETTINGS (REKENING PERUSAHAAN)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (key, value) VALUES (
  'company_bank_account',
  '{"bank_name": "BCA", "account_number": "0000000000", "account_holder": "PT MandorAja Konstruksi"}'::jsonb
) ON CONFLICT (key) DO NOTHING;

-- ==========================================
-- 3. TABEL PROJECTS & STATE MACHINE
-- ==========================================
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  surveyor_id UUID NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  mandor_id UUID NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 150),
  category TEXT NOT NULL CHECK (char_length(trim(category)) BETWEEN 2 AND 50),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 5 AND 2000),
  address TEXT NOT NULL CHECK (char_length(trim(address)) BETWEEN 5 AND 500),
  latitude DOUBLE PRECISION NOT NULL CHECK ((latitude BETWEEN -11.5 AND 6.5) OR (latitude = 0 AND longitude = 0)),
  longitude DOUBLE PRECISION NOT NULL CHECK ((longitude BETWEEN 94.5 AND 141.5) OR (latitude = 0 AND longitude = 0)),
  survey_date TIMESTAMPTZ NULL,
  status TEXT NOT NULL DEFAULT 'pending_survey'
    CHECK (status IN ('pending_survey', 'negotiating', 'awaiting_dp', 'in_progress', 'completed', 'cancelled')),
  cancellation_reason TEXT NULL,
  warranty_end_date TIMESTAMPTZ NULL,
  completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_client_id ON public.projects(client_id);
CREATE INDEX IF NOT EXISTS idx_projects_mandor_id ON public.projects(mandor_id);
CREATE INDEX IF NOT EXISTS idx_projects_surveyor_id ON public.projects(surveyor_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);

CREATE OR REPLACE FUNCTION private.enforce_client_pending_survey_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_active_pending INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_active_pending
  FROM public.projects
  WHERE client_id = NEW.client_id AND status = 'pending_survey';

  IF v_active_pending >= 3 THEN
    RAISE EXCEPTION 'Maximum 3 pending survey requests allowed per client';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_limit_pending_survey ON public.projects;
CREATE TRIGGER trg_limit_pending_survey
  BEFORE INSERT ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.enforce_client_pending_survey_limit();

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
    (OLD.status = 'awaiting_dp' AND NEW.status IN ('in_progress', 'cancelled')) OR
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

DROP TRIGGER IF EXISTS trg_project_state_machine ON public.projects;
CREATE TRIGGER trg_project_state_machine
  BEFORE UPDATE OF status ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.enforce_project_state_machine();

-- ==========================================
-- 4. TABEL SURVEY REPORTS, QUOTATIONS & PAYMENTS
-- ==========================================
CREATE TABLE IF NOT EXISTS public.survey_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  surveyor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  field_notes TEXT NOT NULL CHECK (char_length(trim(field_notes)) BETWEEN 5 AND 3000),
  estimated_volume TEXT NULL,
  photo_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_survey_reports_project_id ON public.survey_reports(project_id);

CREATE TABLE IF NOT EXISTS public.quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  version INTEGER NOT NULL CHECK (version >= 1),
  items JSONB NOT NULL,
  total_amount BIGINT NOT NULL CHECK (total_amount > 0),
  termin_plan JSONB NOT NULL,
  estimated_days INTEGER NOT NULL CHECK (estimated_days BETWEEN 1 AND 730),
  revision_notes TEXT NULL,
  status TEXT NOT NULL DEFAULT 'sent'
    CHECK (status IN ('sent', 'superseded', 'revision_requested', 'approved', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_approved_quotation_per_project
  ON public.quotations(project_id) WHERE status = 'approved';

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  quotation_id UUID NOT NULL REFERENCES public.quotations(id) ON DELETE RESTRICT,
  termin_order INTEGER NOT NULL CHECK (termin_order >= 1),
  termin_name TEXT NOT NULL CHECK (char_length(trim(termin_name)) BETWEEN 2 AND 100),
  amount BIGINT NOT NULL CHECK (amount > 0),
  proof_image_path TEXT NULL,
  upload_attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (upload_attempt_count <= 5),
  status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (status IN ('unpaid', 'pending_verification', 'verified', 'rejected', 'refunded', 'cancelled')),
  rejection_reason TEXT NULL,
  refund_notes TEXT NULL,
  verified_by UUID NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  verified_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (quotation_id, termin_order)
);
CREATE INDEX IF NOT EXISTS idx_payments_project_id ON public.payments(project_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);

-- ==========================================
-- 5. TABEL PROJECT LOGS, EXPENSES, CHAT, AUDIT & PUSH
-- ==========================================
CREATE TABLE IF NOT EXISTS public.project_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_report_id UUID UNIQUE NOT NULL,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  mandor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  progress_percentage INTEGER NOT NULL CHECK (progress_percentage BETWEEN 0 AND 100),
  notes TEXT NOT NULL CHECK (char_length(trim(notes)) BETWEEN 3 AND 2000),
  photo_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_project_logs_project_progress ON public.project_logs(project_id, progress_percentage DESC);

CREATE OR REPLACE FUNCTION private.enforce_monotonic_progress()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_max_progress INTEGER;
  v_proj_status TEXT;
BEGIN
  SELECT status INTO v_proj_status FROM public.projects WHERE id = NEW.project_id FOR UPDATE;
  IF v_proj_status IS DISTINCT FROM 'in_progress' THEN
    RAISE EXCEPTION 'Logs can only be submitted when project is in_progress';
  END IF;

  SELECT COALESCE(MAX(progress_percentage), 0) INTO v_max_progress
  FROM public.project_logs WHERE project_id = NEW.project_id;

  IF NEW.progress_percentage < v_max_progress THEN
    RAISE EXCEPTION 'Progress (%) cannot be lower than previous maximum (%)', NEW.progress_percentage, v_max_progress;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_monotonic_progress ON public.project_logs;
CREATE TRIGGER trg_enforce_monotonic_progress
  BEFORE INSERT ON public.project_logs
  FOR EACH ROW EXECUTE FUNCTION private.enforce_monotonic_progress();

CREATE TABLE IF NOT EXISTS public.project_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expense_type TEXT NOT NULL CHECK (expense_type IN ('material', 'labor_wage', 'operational')),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 3 AND 500),
  amount BIGINT NOT NULL CHECK (amount > 0),
  receipt_path TEXT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  approved_by UUID NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_project_expenses_project_id ON public.project_expenses(project_id);
CREATE INDEX IF NOT EXISTS idx_project_expenses_requested_by ON public.project_expenses(requested_by);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'quotation_card')),
  content TEXT NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 3000),
  quotation_id UUID NULL REFERENCES public.quotations(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_project_created ON public.chat_messages(project_id, created_at);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id UUID NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.push_tokens (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expo_push_token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, expo_push_token)
);

-- ==========================================
-- 6. RLS HELPER FUNCTIONS
-- ==========================================
CREATE OR REPLACE FUNCTION private.is_active_user()
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_active_admin()
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_mfa_admin()
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT private.is_active_admin() AND COALESCE(auth.jwt()->>'aal', 'aal1') = 'aal2';
$$;

GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_active_user(), private.is_active_admin(), private.is_mfa_admin() TO authenticated;

-- ==========================================
-- 7. RLS POLICIES & PER-COLUMN GRANTS
-- ==========================================
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name) ON public.profiles TO authenticated;
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT TO authenticated
  USING (((SELECT auth.uid()) = id AND is_active = true) OR private.is_active_admin());
CREATE POLICY "profiles_update_name" ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id AND is_active = true)
  WITH CHECK ((SELECT auth.uid()) = id AND is_active = true);

GRANT SELECT ON public.app_settings TO authenticated;
CREATE POLICY "settings_select_active" ON public.app_settings FOR SELECT TO authenticated
  USING (private.is_active_user());

GRANT SELECT ON public.projects TO authenticated;
GRANT INSERT (client_id, title, category, description, address, latitude, longitude) ON public.projects TO authenticated;
CREATE POLICY "projects_select" ON public.projects FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      client_id = (SELECT auth.uid())
      OR (surveyor_id = (SELECT auth.uid()) AND status = 'pending_survey')
      OR (mandor_id = (SELECT auth.uid()) AND status = 'in_progress')
      OR private.is_active_admin()
    )
  );
CREATE POLICY "projects_insert_client" ON public.projects FOR INSERT TO authenticated
  WITH CHECK (private.is_active_user() AND client_id = (SELECT auth.uid()));

GRANT SELECT ON public.survey_reports TO authenticated;
GRANT INSERT (project_id, surveyor_id, field_notes, estimated_volume, photo_paths) ON public.survey_reports TO authenticated;
CREATE POLICY "survey_reports_select" ON public.survey_reports FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      private.is_active_admin()
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.surveyor_id = (SELECT auth.uid()) AND p.status = 'pending_survey')
    )
  );
CREATE POLICY "survey_reports_insert" ON public.survey_reports FOR INSERT TO authenticated
  WITH CHECK (
    private.is_active_user() AND surveyor_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.surveyor_id = (SELECT auth.uid()) AND p.status = 'pending_survey')
  );

GRANT SELECT ON public.quotations, public.payments TO authenticated;
CREATE POLICY "quotations_select" ON public.quotations FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      private.is_active_admin()
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.client_id = (SELECT auth.uid()))
    )
  );
CREATE POLICY "payments_select" ON public.payments FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      private.is_active_admin()
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.client_id = (SELECT auth.uid()))
    )
  );

GRANT SELECT ON public.chat_messages TO authenticated;
GRANT INSERT (project_id, sender_id, message_type, content, quotation_id) ON public.chat_messages TO authenticated;
CREATE POLICY "chat_select" ON public.chat_messages FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      private.is_active_admin()
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.client_id = (SELECT auth.uid()))
    )
  );
CREATE POLICY "chat_insert" ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    private.is_active_user() AND sender_id = (SELECT auth.uid()) AND (
      private.is_active_admin()
      OR (
        message_type IN ('text', 'image')
        AND quotation_id IS NULL
        AND EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id = project_id
            AND p.client_id = (SELECT auth.uid())
            AND (
              p.status NOT IN ('completed', 'cancelled')
              OR (p.status = 'completed' AND p.warranty_end_date > now())
            )
        )
      )
    )
  );

GRANT SELECT ON public.project_logs TO authenticated;
GRANT INSERT (client_report_id, project_id, mandor_id, progress_percentage, notes, photo_paths) ON public.project_logs TO authenticated;
CREATE POLICY "logs_select" ON public.project_logs FOR SELECT TO authenticated
  USING (
    private.is_active_user() AND (
      private.is_active_admin()
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.client_id = (SELECT auth.uid()))
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.mandor_id = (SELECT auth.uid()) AND p.status = 'in_progress')
    )
  );
CREATE POLICY "logs_insert_mandor" ON public.project_logs FOR INSERT TO authenticated
  WITH CHECK (
    private.is_active_user() AND mandor_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.mandor_id = (SELECT auth.uid()) AND p.status = 'in_progress')
  );

GRANT SELECT ON public.project_expenses TO authenticated;
GRANT INSERT (project_id, requested_by, expense_type, description, amount, receipt_path) ON public.project_expenses TO authenticated;
CREATE POLICY "expenses_select" ON public.project_expenses FOR SELECT TO authenticated
  USING (private.is_active_user() AND (private.is_active_admin() OR requested_by = (SELECT auth.uid())));
CREATE POLICY "expenses_insert_mandor" ON public.project_expenses FOR INSERT TO authenticated
  WITH CHECK (
    private.is_active_user()
    AND requested_by = (SELECT auth.uid())
    AND status = 'pending'
    AND approved_by IS NULL
    AND reviewed_at IS NULL
    AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.mandor_id = (SELECT auth.uid()) AND p.status = 'in_progress')
  );

GRANT SELECT ON public.audit_logs TO authenticated;
CREATE POLICY "audit_select_admin" ON public.audit_logs FOR SELECT TO authenticated USING (private.is_active_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_tokens TO authenticated;
CREATE POLICY "push_tokens_own" ON public.push_tokens FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND private.is_active_user())
  WITH CHECK (user_id = (SELECT auth.uid()) AND private.is_active_user());

-- ==========================================
-- 8. SECURE VIEWS
-- ==========================================
CREATE OR REPLACE VIEW public.mandor_active_contacts AS
SELECT p.id AS project_id, c.full_name AS client_name, c.phone AS client_phone
FROM public.projects p
JOIN public.profiles c ON c.id = p.client_id
WHERE private.is_active_user()
  AND (
    (p.surveyor_id = (SELECT auth.uid()) AND p.status = 'pending_survey')
    OR (p.mandor_id = (SELECT auth.uid()) AND p.status = 'in_progress')
  );

CREATE OR REPLACE VIEW public.client_assigned_staff AS
SELECT p.id AS project_id, m.full_name AS mandor_name, s.full_name AS surveyor_name
FROM public.projects p
LEFT JOIN public.profiles m ON m.id = p.mandor_id
LEFT JOIN public.profiles s ON s.id = p.surveyor_id
WHERE private.is_active_user() AND p.client_id = (SELECT auth.uid());

REVOKE ALL ON public.mandor_active_contacts, public.client_assigned_staff FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.mandor_active_contacts, public.client_assigned_staff TO authenticated;

-- ==========================================
-- 9. STORAGE BUCKETS & POLICIES
-- ==========================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('payment-proofs', 'payment-proofs', false, 5242880, ARRAY['image/jpeg', 'image/png']),
  ('project-photos', 'project-photos', false, 8388608, ARRAY['image/jpeg', 'image/png']),
  ('expense-receipts', 'expense-receipts', false, 5242880, ARRAY['image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "proofs_insert_client" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND private.is_active_user()
    AND array_length(storage.foldername(name), 1) = 2
    AND EXISTS (
      SELECT 1 FROM public.payments pay
      JOIN public.projects p ON p.id = pay.project_id
      WHERE p.id::text = (storage.foldername(name))[1]
        AND pay.id::text = (storage.foldername(name))[2]
        AND p.client_id = (SELECT auth.uid())
        AND pay.status IN ('unpaid', 'rejected')
        AND pay.upload_attempt_count < 5
    )
    AND (
      SELECT COUNT(*) FROM storage.objects o
      WHERE o.bucket_id = 'payment-proofs'
        AND (storage.foldername(o.name))[1] = (storage.foldername(name))[1]
        AND (storage.foldername(o.name))[2] = (storage.foldername(name))[2]
    ) < 6
  );

CREATE POLICY "proofs_select_owner_or_admin" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND private.is_active_user()
    AND (
      private.is_active_admin()
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id::text = (storage.foldername(name))[1] AND p.client_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY "proj_photos_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'project-photos'
    AND private.is_active_user()
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          private.is_active_admin()
          OR p.client_id = (SELECT auth.uid())
          OR (p.surveyor_id = (SELECT auth.uid()) AND p.status = 'pending_survey')
          OR (p.mandor_id = (SELECT auth.uid()) AND p.status = 'in_progress')
        )
    )
  );

CREATE POLICY "proj_photos_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'project-photos'
    AND private.is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          private.is_active_admin()
          OR p.client_id = (SELECT auth.uid())
          OR (p.surveyor_id = (SELECT auth.uid()) AND p.status = 'pending_survey')
          OR (p.mandor_id = (SELECT auth.uid()) AND p.status = 'in_progress')
        )
    )
  );

CREATE POLICY "receipts_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'expense-receipts'
    AND private.is_active_user()
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
    AND (
      private.is_active_admin()
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id::text = (storage.foldername(name))[1]
          AND p.mandor_id = (SELECT auth.uid())
          AND p.status = 'in_progress'
      )
    )
  );

CREATE POLICY "receipts_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'expense-receipts'
    AND private.is_active_user()
    AND (
      private.is_active_admin()
      OR (storage.foldername(name))[2] = (SELECT auth.uid())::text
    )
  );

-- ==========================================
-- 10. HARDENED RPCs
-- ==========================================
CREATE OR REPLACE FUNCTION public.rpc_approve_quotation(p_quotation_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_project_id UUID;
  v_client_id UUID;
  v_proj_status TEXT;
  v_quot_status TEXT;
  v_quot_ver INTEGER;
  v_max_ver INTEGER;
  v_termin_plan JSONB;
  v_idx INTEGER := 0;
  v_t JSONB;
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

  SELECT status, version, termin_plan INTO v_quot_status, v_quot_ver, v_termin_plan
  FROM public.quotations WHERE id = p_quotation_id FOR UPDATE;
  SELECT MAX(version) INTO v_max_ver FROM public.quotations WHERE project_id = v_project_id;

  IF v_quot_status IS DISTINCT FROM 'sent' OR v_quot_ver IS DISTINCT FROM v_max_ver THEN
    RAISE EXCEPTION 'Quotation is not the latest active offer';
  END IF;

  UPDATE public.quotations SET status = 'approved' WHERE id = p_quotation_id;
  UPDATE public.projects SET status = 'awaiting_dp' WHERE id = v_project_id;

  FOR v_t IN SELECT * FROM jsonb_array_elements(v_termin_plan) LOOP
    v_idx := v_idx + 1;
    INSERT INTO public.payments (project_id, quotation_id, termin_order, termin_name, amount, status)
    VALUES (v_project_id, p_quotation_id, v_idx, v_t->>'termin_name', (v_t->>'amount_idr')::BIGINT, 'unpaid');
  END LOOP;

  INSERT INTO public.audit_logs (actor_id, action, target_table, target_id)
  VALUES ((SELECT auth.uid()), 'APPROVE_QUOTATION', 'quotations', p_quotation_id);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rpc_approve_quotation(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_approve_quotation(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.rpc_request_revision(p_quotation_id UUID, p_notes TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_project_id UUID;
  v_client_id UUID;
  v_proj_status TEXT;
  v_quot_status TEXT;
BEGIN
  IF NOT private.is_active_user() THEN RAISE EXCEPTION 'Inactive user'; END IF;
  IF p_quotation_id IS NULL OR char_length(trim(COALESCE(p_notes, ''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Invalid quotation_id or revision notes';
  END IF;

  SELECT project_id INTO v_project_id FROM public.quotations WHERE id = p_quotation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quotation not found'; END IF;

  SELECT client_id, status INTO v_client_id, v_proj_status
  FROM public.projects WHERE id = v_project_id FOR UPDATE;
  IF NOT FOUND OR v_client_id IS DISTINCT FROM (SELECT auth.uid()) OR v_proj_status IS DISTINCT FROM 'negotiating' THEN
    RAISE EXCEPTION 'Cannot request revision';
  END IF;

  SELECT status INTO v_quot_status FROM public.quotations WHERE id = p_quotation_id FOR UPDATE;
  IF v_quot_status IS DISTINCT FROM 'sent' THEN RAISE EXCEPTION 'Quotation status must be sent'; END IF;

  UPDATE public.quotations SET status = 'revision_requested', revision_notes = trim(p_notes) WHERE id = p_quotation_id;
  INSERT INTO public.chat_messages (project_id, sender_id, message_type, content)
  VALUES (v_project_id, (SELECT auth.uid()), 'text', 'Permintaan Revisi RAB: ' || trim(p_notes));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rpc_request_revision(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_request_revision(UUID, TEXT) TO authenticated;
