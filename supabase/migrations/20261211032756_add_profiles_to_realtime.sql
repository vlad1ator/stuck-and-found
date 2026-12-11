-- Stream profile inserts/updates to the wall. Realtime respects RLS,
-- so only authenticated (incl. anonymous) users receive changes.
alter publication supabase_realtime add table public.profiles;
