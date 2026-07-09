-- Voxly: atomic matchmaking function
-- Run this AFTER 001_init.sql in the Supabase SQL Editor.
--
-- Atomically claims a compatible waiting user from the pool.
-- Compatibility rules (both directions):
--   * same mode
--   * candidate.country_wanted is 'ANY' or equals seeker country
--   * seeker country_wanted is 'ANY' or equals candidate country
-- Preference: candidates sharing at least one interest first (when seeker has interests),
-- then oldest first. Stale entries (>30s) are purged before matching.

create or replace function public.claim_match(
  p_session_id text,
  p_mode text,
  p_country text,
  p_country_wanted text,
  p_interests text[]
)
returns table (
  matched_session text,
  matched_handle text,
  matched_country text,
  matched_interests text[]
)
language plpgsql
security definer
set search_path = public
as $$
declare
  claimed record;
begin
  -- purge stale pool entries (ghost users)
  delete from waiting_pool where created_at < now() - interval '30 seconds';

  -- never match with self / remove any previous entry of this user
  delete from waiting_pool where session_id = p_session_id;

  select * into claimed
  from waiting_pool w
  where w.mode = p_mode
    and (w.country_wanted = 'ANY' or w.country_wanted = p_country)
    and (p_country_wanted = 'ANY' or w.country = p_country_wanted)
  order by
    (case when p_interests is not null and array_length(p_interests, 1) > 0
          and w.interests && p_interests then 0 else 1 end),
    w.created_at asc
  limit 1
  for update skip locked;

  if claimed.id is null then
    return;
  end if;

  delete from waiting_pool where id = claimed.id;

  return query select claimed.session_id, claimed.handle, claimed.country, claimed.interests;
end;
$$;

-- lock down execution to service role only
revoke execute on function public.claim_match(text, text, text, text, text[]) from public, anon, authenticated;
