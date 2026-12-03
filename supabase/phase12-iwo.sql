-- Phase 12: Iwo CBT Center tests.
-- Records which attempts used the Iwo CBT Center rules (5 questions a page, 1 minute on the clock = 30 seconds).
-- Existing tests stay as they are (false). Run this once in the Supabase SQL Editor before the new code is deployed.

alter table public.attempts add column if not exists iwo_center boolean not null default false;
