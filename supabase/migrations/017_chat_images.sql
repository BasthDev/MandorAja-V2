-- 017_chat_images.sql
-- Bucket khusus gambar chat. Strukturnya: {project_id}/{sender_id}/{file}.jpg
-- Akses mengikuti aturan chat_messages: client pemilik proyek, mandor yang
-- ditugaskan, atau admin.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('chat-images', 'chat-images', false, 8388608, ARRAY['image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

-- Helper: user boleh akses chat project ini (client owner / mandor assigned / admin)
CREATE OR REPLACE FUNCTION private.can_access_chat_project(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.is_active_user() AND (
    private.is_active_admin()
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = p_project_id AND p.client_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = p_project_id AND p.mandor_id = (SELECT auth.uid())
    )
  );
$$;

CREATE POLICY "chat_images_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-images'
    AND private.is_active_user()
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
    AND private.can_access_chat_project(((storage.foldername(name))[1])::uuid)
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          -- Client: boleh selama proyek aktif / masa garansi
          (p.client_id = (SELECT auth.uid()) AND (
            p.status NOT IN ('completed', 'cancelled')
            OR (p.status = 'completed' AND p.warranty_end_date > now())
          ))
          OR
          -- Mandor assigned: boleh selama belum selesai/dibatalkan
          (p.mandor_id = (SELECT auth.uid()) AND p.status NOT IN ('completed', 'cancelled'))
        )
    )
  );

CREATE POLICY "chat_images_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'chat-images'
    AND private.can_access_chat_project(((storage.foldername(name))[1])::uuid)
  );
