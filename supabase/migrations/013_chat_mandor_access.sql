-- 013_chat_mandor_access.sql
-- Longgarkan RLS chat_messages: mandor yang ditugaskan ke proyek boleh
-- membaca riwayat chat dan mengirim pesan text/gambar.
-- Sebelumnya hanya client pemilik proyek + admin yang bisa akses.

DROP POLICY IF EXISTS "chat_select" ON public.chat_messages;
DROP POLICY IF EXISTS "chat_insert" ON public.chat_messages;

CREATE POLICY "chat_select" ON public.chat_messages FOR SELECT TO authenticated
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

CREATE POLICY "chat_insert" ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    private.is_active_user()
    AND sender_id = (SELECT auth.uid())
    AND (
      private.is_active_admin()
      OR (
        message_type IN ('text', 'image')
        AND quotation_id IS NULL
        AND (
          -- Client: boleh chat selama proyek aktif / masa garansi
          EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_id
              AND p.client_id = (SELECT auth.uid())
              AND (
                p.status NOT IN ('completed', 'cancelled')
                OR (p.status = 'completed' AND p.warranty_end_date > now())
              )
          )
          OR
          -- Mandor assigned: boleh chat selama proyek belum selesai/dibatalkan
          EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_id
              AND p.mandor_id = (SELECT auth.uid())
              AND p.status NOT IN ('completed', 'cancelled')
          )
        )
      )
    )
  );
