-- 012_chat_seen.sql
-- Menambahkan kolom seen (boolean) pada chat_messages & izin UPDATE untuk menandai pesan sudah dibaca

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS seen boolean NOT NULL DEFAULT false;

GRANT UPDATE ON public.chat_messages TO authenticated;

DROP POLICY IF EXISTS "Authenticated mark chat_messages seen" ON public.chat_messages;
CREATE POLICY "Authenticated mark chat_messages seen"
ON public.chat_messages
FOR UPDATE
TO authenticated
USING (sender_id <> auth.uid())
WITH CHECK (sender_id <> auth.uid());
