-- Phase 13: generate questions from lecturer PDFs.
-- Run this once in the Supabase SQL Editor (staging first, then production).
-- Run it AFTER phase12-iwo.sql.

-- 1. Demo questions: the existing bank becomes a shared demo set that everyone can practise with.
alter table public.questions add column if not exists is_demo boolean not null default false;

-- Mark every question that exists right now as demo. Run this once.
update public.questions set is_demo = true where is_demo = false;

-- 2. Each user's Anthropic API key, stored encrypted by the server.
-- No policy is given to signed-in users, so they cannot read or write this table directly.
-- Only the server (service role) reads and writes it, after checking who the user is.
create table if not exists public.user_api_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_api_keys enable row level security;

-- 3. Generation jobs: one row per uploaded PDF.
create table if not exists public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  file_path text not null,
  subject text not null,
  year int,
  pages int,
  status text not null default 'queued'
    check (status in ('queued', 'extracting', 'generating', 'ready', 'failed')),
  sections_total int not null default 0,
  sections_done int not null default 0,
  error text,
  created_at timestamptz not null default now()
);
alter table public.generation_jobs enable row level security;

create policy "generation jobs: owners read"
  on public.generation_jobs for select to authenticated
  using (user_id = auth.uid());

create policy "generation jobs: owners add"
  on public.generation_jobs for insert to authenticated
  with check (user_id = auth.uid());

create policy "generation jobs: owners delete"
  on public.generation_jobs for delete to authenticated
  using (user_id = auth.uid());

-- 4. Generated questions: drafts waiting for review. Approved ones are copied into questions.
create table if not exists public.generated_questions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.generation_jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  year int,
  body text not null,
  options jsonb not null,
  correct_indices int[] not null check (cardinality(correct_indices) >= 1),
  explanation text,
  status text not null default 'draft' check (status in ('draft', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.generated_questions enable row level security;

create policy "generated questions: owners read"
  on public.generated_questions for select to authenticated
  using (user_id = auth.uid());

create policy "generated questions: owners edit"
  on public.generated_questions for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "generated questions: owners delete"
  on public.generated_questions for delete to authenticated
  using (user_id = auth.uid());

-- 5. Private PDF storage: each user can only reach files in their own folder (named by their user id).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lecture-pdfs', 'lecture-pdfs', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy "lecture pdfs: owners read"
  on storage.objects for select to authenticated
  using (bucket_id = 'lecture-pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "lecture pdfs: owners upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'lecture-pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "lecture pdfs: owners delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'lecture-pdfs' and (storage.foldername(name))[1] = auth.uid()::text);
