-- =========================================================================
-- Migration 003: Profile Avatar & Self-service Phone Update
-- Paste & Run this in Supabase Dashboard -> SQL Editor
-- =========================================================================

-- 1. Kolom avatar_url di profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;

-- 2. User boleh update phone & avatar_url miliknya sendiri
--    (full_name sudah di-grant di migration 001)
GRANT UPDATE (phone, avatar_url) ON public.profiles TO authenticated;

-- 3. Bucket khusus avatar (private, pakai signed URL seperti project-photos)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Path format: {user_id}/avatar.jpg  ->  foldername(name)[1] = auth.uid()

CREATE POLICY "avatars_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND private.is_active_user()
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_select_own_or_admin" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND private.is_active_user()
    AND (
      private.is_active_admin()
      OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
    )
  );

CREATE POLICY "avatars_update_own" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND private.is_active_user()
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND private.is_active_user()
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND private.is_active_user()
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );
