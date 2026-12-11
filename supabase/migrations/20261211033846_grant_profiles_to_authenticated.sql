-- This project does not auto-grant table privileges to API roles.
-- Grant only what the RLS policies allow; RLS still limits writes to id = auth.uid().
grant select, insert, update on table public.profiles to authenticated;
