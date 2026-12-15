-- =========================================================================
-- Migration 002: Client Initial Survey Photos per Project
-- Paste & Run this in Supabase Dashboard -> SQL Editor
-- =========================================================================

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS photo_paths JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Allow client to attach uploaded photo paths to their own pending_survey project
GRANT UPDATE (photo_paths) ON public.projects TO authenticated;

DROP POLICY IF EXISTS "projects_update_photos_client" ON public.projects;
CREATE POLICY "projects_update_photos_client" ON public.projects
  FOR UPDATE TO authenticated
  USING (
    private.is_active_user()
    AND client_id = (SELECT auth.uid())
    AND status = 'pending_survey'
  )
  WITH CHECK (
    private.is_active_user()
    AND client_id = (SELECT auth.uid())
    AND status = 'pending_survey'
  );
