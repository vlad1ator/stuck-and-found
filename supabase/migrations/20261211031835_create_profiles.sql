-- Profiles: one row per attendee (anonymous or signed-in auth user).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  building text not null,   -- "What are you building?" (one sentence)
  needs text not null,      -- "What are you stuck on right now?" (one sentence)
  can_help text,            -- "What could you help someone with in 5 minutes?" (optional)
  spot_me text,             -- "How can people spot you?" (optional)
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

-- Anonymous users have the "authenticated" role, so they are covered here.
create policy "Authenticated users can read all profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
