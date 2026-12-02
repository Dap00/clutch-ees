-- Phase 1 changes. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Run this AFTER schema.sql.

-- Each test remembers which questions it contains, in order.
alter table public.attempts
  add column if not exists question_ids uuid[] not null default '{}';

-- Needed so answers can be changed during a test (saved as you tap).
create policy "attempt answers: owners update"
  on public.attempt_answers for update to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()));
