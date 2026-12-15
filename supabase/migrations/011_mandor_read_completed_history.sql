-- 011_mandor_read_completed_history.sql
-- Mandor yang ditugaskan tetap bisa membaca riwayat laporan & foto proyek
-- setelah status berubah (completed/cancelled), tidak hanya saat in_progress.
-- Client & admin tidak berubah.

-- 1) project_logs: SELECT untuk mandor pemilik proyek tanpa syarat status
DROP POLICY IF EXISTS "logs_select" ON public.project_logs;
CREATE POLICY "logs_select" ON public.project_logs FOR SELECT TO authenticated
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

-- 2) storage project-photos: SELECT untuk mandor pemilik proyek tanpa syarat status
DROP POLICY IF EXISTS "proj_photos_select" ON storage.objects;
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
          OR p.mandor_id = (SELECT auth.uid())
        )
    )
  );
