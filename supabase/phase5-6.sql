-- Phase 5 and 6 migration. Run ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
-- Existing questions and answers are kept and converted automatically.

-- 1. Questions can have one or more correct answers.
alter table public.questions add column if not exists correct_indices int[];
update public.questions set correct_indices = array[correct_index] where correct_indices is null;
alter table public.questions alter column correct_indices set not null;
alter table public.questions drop constraint if exists correct_indices_not_empty;
alter table public.questions add constraint correct_indices_not_empty check (cardinality(correct_indices) >= 1);

-- 2. Answers can pick one or more options.
alter table public.attempt_answers add column if not exists selected_indices int[] not null default '{}';
update public.attempt_answers
  set selected_indices = array[selected_index]
  where selected_index is not null and cardinality(selected_indices) = 0;

-- 3. Owners can change their own answers while a test is running (needed for saving changes).
drop policy if exists "attempt answers: owners update" on public.attempt_answers;
create policy "attempt answers: owners update"
  on public.attempt_answers for update to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()));
