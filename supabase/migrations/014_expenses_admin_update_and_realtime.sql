-- 014_expenses_admin_update_and_realtime.sql
-- 1. Aktifkan Supabase Realtime untuk chat_messages (postgres_changes INSERT)
-- 2. Izinkan admin approve/reject project_expenses (UPDATE status/approved_by/reviewed_at)

-- ==========================================
-- 1. REALTIME PUBLICATION
-- ==========================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  END IF;
END $$;

-- ==========================================
-- 2. ADMIN APPROVE/REJECT EXPENSES
-- ==========================================
GRANT UPDATE (status, approved_by, reviewed_at) ON public.project_expenses TO authenticated;

DROP POLICY IF EXISTS "expenses_update_admin" ON public.project_expenses;
CREATE POLICY "expenses_update_admin" ON public.project_expenses FOR UPDATE TO authenticated
  USING (private.is_active_admin())
  WITH CHECK (
    private.is_active_admin()
    AND status IN ('approved', 'rejected')
    AND approved_by = (SELECT auth.uid())
  );
