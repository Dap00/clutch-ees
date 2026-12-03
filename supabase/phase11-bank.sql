-- Phase 11: the question bank is open to signed-in users again.
-- Everyone sees, edits and deletes only the questions they added.
-- Admins (public.admins) still see and edit every question.
-- Run this once in the Supabase SQL Editor.

drop policy if exists "questions: admins read" on public.questions;
drop policy if exists "questions: admins add" on public.questions;
drop policy if exists "questions: admins edit" on public.questions;
drop policy if exists "questions: admins delete" on public.questions;
drop policy if exists "questions: owners or admins read" on public.questions;
drop policy if exists "questions: signed-in users add" on public.questions;
drop policy if exists "questions: owners or admins edit" on public.questions;
drop policy if exists "questions: owners or admins delete" on public.questions;

create policy "questions: owners or admins read" on public.questions
  for select to authenticated
  using (created_by = auth.uid() or public.is_admin());

create policy "questions: signed-in users add" on public.questions
  for insert to authenticated
  with check (created_by = auth.uid());

create policy "questions: owners or admins edit" on public.questions
  for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

create policy "questions: owners or admins delete" on public.questions
  for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());
