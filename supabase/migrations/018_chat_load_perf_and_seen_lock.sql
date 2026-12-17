-- 018_chat_load_perf_and_seen_lock.sql
-- Faster project lists and unread-chat counts, and a tighter chat UPDATE grant.
--
-- List screens: projects filtered by client_id / mandor_id and ordered by created_at.
-- Unread badge: project_id = ? AND seen = false AND sender_id <> auth.uid().
-- UPDATE used to allow any authenticated user to rewrite every column of a
-- message they did not send. Column grant + policy now allow only seen=false -> true
-- for a project member.

-- Composite indexes: equality column first, sort column last.
-- The leftmost prefix still serves lookups on client_id / mandor_id alone,
-- so the older single-column indexes are redundant.
CREATE INDEX IF NOT EXISTS idx_projects_client_created
  ON public.projects (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_mandor_created
  ON public.projects (mandor_id, created_at DESC)
  WHERE mandor_id IS NOT NULL;

DROP INDEX IF EXISTS public.idx_projects_client_id;
DROP INDEX IF EXISTS public.idx_projects_mandor_id;

-- Partial index: unread rows are the only ones the badge counts.
CREATE INDEX IF NOT EXISTS idx_chat_messages_unread
  ON public.chat_messages (project_id, sender_id)
  WHERE seen = false;

-- Latest-page reads use idx_chat_messages_project_created (project_id, created_at)
-- with a backward scan + LIMIT. No second btree on the same columns.

REVOKE UPDATE ON public.chat_messages FROM authenticated;
GRANT UPDATE (seen) ON public.chat_messages TO authenticated;

DROP POLICY IF EXISTS "Authenticated mark chat_messages seen" ON public.chat_messages;
DROP POLICY IF EXISTS "chat_mark_seen" ON public.chat_messages;

CREATE POLICY "chat_mark_seen"
ON public.chat_messages
FOR UPDATE
TO authenticated
USING (
  seen = false
  AND sender_id <> (SELECT auth.uid())
  AND (SELECT private.can_access_chat_project(project_id))
)
WITH CHECK (
  seen = true
  AND sender_id <> (SELECT auth.uid())
  AND (SELECT private.can_access_chat_project(project_id))
);
