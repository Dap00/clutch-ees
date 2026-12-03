-- Phase 10: admins, profiles, answer privacy, issue reports.
-- Run ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
-- Run this BEFORE the code update goes live.

-- 1. Admins: emails allowed to manage the question bank.
create table if not exists public.admins (email text primary key);
alter table public.admins enable row level security; -- no policies: only the SQL Editor can change it
insert into public.admins (email) values ('danieldapo2022@gmail.com') on conflict do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users u
    join public.admins a on lower(a.email) = lower(u.email)
    where u.id = auth.uid()
  );
$$;
grant execute on function public.is_admin() to authenticated;

-- 2. Profiles: display name and leaderboard choice (off by default).
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  show_on_leaderboard boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles: owners read" on public.profiles;
create policy "profiles: owners read" on public.profiles
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "profiles: owners insert" on public.profiles;
create policy "profiles: owners insert" on public.profiles
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "profiles: owners update" on public.profiles;
create policy "profiles: owners update" on public.profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3. Issue reports sent from the profile page. Admins read them in the Supabase Table Editor.
create table if not exists public.issue_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.issue_reports enable row level security;

drop policy if exists "reports: signed-in users send" on public.issue_reports;
create policy "reports: signed-in users send" on public.issue_reports
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "reports: admins read" on public.issue_reports;
create policy "reports: admins read" on public.issue_reports
  for select to authenticated using (public.is_admin());

-- 4. Questions: only admins can read or change the table, so answers stay private.
drop policy if exists "questions: logged-in users read" on public.questions;
drop policy if exists "questions: logged-in users add" on public.questions;
drop policy if exists "questions: creators edit or delete own" on public.questions;
drop policy if exists "questions: creators delete own" on public.questions;
drop policy if exists "questions: admins read" on public.questions;
drop policy if exists "questions: admins add" on public.questions;
drop policy if exists "questions: admins edit" on public.questions;
drop policy if exists "questions: admins delete" on public.questions;

create policy "questions: admins read" on public.questions
  for select to authenticated using (public.is_admin());
create policy "questions: admins add" on public.questions
  for insert to authenticated with check (public.is_admin());
create policy "questions: admins edit" on public.questions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "questions: admins delete" on public.questions
  for delete to authenticated using (public.is_admin());

-- 5. Students read questions through this view. It leaves out the correct answers and explanations.
create or replace view public.questions_public as
  select id, subject, year, body, options, cardinality(correct_indices) as answer_count
  from public.questions;
grant select on public.questions_public to authenticated;

-- 6. Leaderboard: only people who turned it on appear.
drop function if exists public.leaderboard();
create or replace function public.leaderboard()
returns table (display_name text, sessions int, correct int, total int, accuracy int)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    coalesce(nullif(trim(p.display_name), ''), nullif(trim(u.raw_user_meta_data->>'full_name'), ''), 'Player') as display_name,
    count(a.id)::int as sessions,
    coalesce(sum(a.score), 0)::int as correct,
    coalesce(sum(a.total), 0)::int as total,
    case when coalesce(sum(a.total), 0) = 0
      then 0
      else round(100.0 * sum(a.score) / sum(a.total))::int
    end as accuracy
  from auth.users u
  join public.profiles p on p.user_id = u.id and p.show_on_leaderboard
  left join public.attempts a on a.user_id = u.id and a.submitted_at is not null
  group by u.id, p.display_name
  order by 3 desc, 5 desc, 1
  limit 200;
$$;
revoke all on function public.leaderboard() from public;
grant execute on function public.leaderboard() to authenticated;
