-- Ranks other people by mutual helpfulness:
--   they can help with what I'm stuck on  +  I can help with what they're stuck on.
-- Falls back to what someone builds when they left "can help with" empty.
-- Security invoker: RLS on profiles applies to the caller.
create or replace function public.match_people(match_count int default 3)
returns table (
  id uuid,
  name text,
  building text,
  needs text,
  can_help text,
  spot_me text,
  score double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    other.id,
    other.name,
    other.building,
    other.needs,
    other.can_help,
    other.spot_me,
    (1 - (coalesce(other.help_embedding, other.building_embedding) <=> me.needs_embedding))
      + (1 - (coalesce(me.help_embedding, me.building_embedding) <=> other.needs_embedding)) as score
  from public.profiles me
  join public.profiles other on other.id <> me.id
  where me.id = auth.uid()
    and me.needs_embedding is not null
    and me.building_embedding is not null
    and other.needs_embedding is not null
    and other.building_embedding is not null
  order by score desc
  limit least(greatest(match_count, 1), 50);
$$;

revoke execute on function public.match_people(int) from public, anon;
grant execute on function public.match_people(int) to authenticated;
