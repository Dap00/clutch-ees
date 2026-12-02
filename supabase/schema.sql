-- Clutch Ees schema. Run once in Supabase: SQL Editor -> New query -> paste -> Run.

-- Shared question bank: every logged-in user can read and add questions.
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  year int,
  body text not null,
  options jsonb not null,              -- array of answer strings, e.g. ["A text","B text","C text","D text"]
  correct_index int not null check (correct_index >= 0),
  explanation text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint options_is_array check (jsonb_typeof(options) = 'array')
);

-- One row per test or practice session, owned by the user who took it.
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('timed', 'practice')),
  subject text,
  time_limit_seconds int not null default 420,  -- 7 minutes
  started_at timestamptz not null default now(), -- set by the server, not the browser
  submitted_at timestamptz,
  score int,
  total int,
  timed_out boolean not null default false
);

-- One row per answered question in an attempt.
create table if not exists public.attempt_answers (
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_index int,
  is_correct boolean not null default false,
  primary key (attempt_id, question_id)
);

-- Row Level Security
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;

create policy "questions: logged-in users read"
  on public.questions for select to authenticated using (true);

create policy "questions: logged-in users add"
  on public.questions for insert to authenticated
  with check (created_by = auth.uid());

create policy "questions: creators edit or delete own"
  on public.questions for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

create policy "questions: creators delete own"
  on public.questions for delete to authenticated
  using (created_by = auth.uid());

create policy "attempts: owners read"
  on public.attempts for select to authenticated using (user_id = auth.uid());

create policy "attempts: owners start"
  on public.attempts for insert to authenticated with check (user_id = auth.uid());

create policy "attempts: owners update"
  on public.attempts for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "attempt answers: owners read"
  on public.attempt_answers for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()));

create policy "attempt answers: owners write"
  on public.attempt_answers for insert to authenticated
  with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()));
