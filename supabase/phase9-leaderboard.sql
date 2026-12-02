-- Phase 9 leaderboard. Run ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
-- Shows every signed-up user's display name and totals, and nothing else (no emails, no answers).

create or replace function public.leaderboard()
returns table (display_name text, sessions int, correct int, total int, accuracy int)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), 'Player') as display_name,
    count(a.id)::int as sessions,
    coalesce(sum(a.score), 0)::int as correct,
    coalesce(sum(a.total), 0)::int as total,
    case when coalesce(sum(a.total), 0) = 0
      then 0
      else round(100.0 * sum(a.score) / sum(a.total))::int
    end as accuracy
  from auth.users u
  left join public.attempts a
    on a.user_id = u.id and a.submitted_at is not null
  group by u.id
  order by correct desc, accuracy desc, display_name
  limit 200;
$$;

revoke all on function public.leaderboard() from public;
grant execute on function public.leaderboard() to authenticated;
