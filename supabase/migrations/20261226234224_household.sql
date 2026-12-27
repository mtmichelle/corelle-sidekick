-- M1: households, household members and profiles.
--
-- Accounts and households are created only by the setup script (which uses
-- the secret key). Signed-in users can read their own household and edit
-- their own profile, nothing else. RLS is turned on for every table here.

-- Helper functions live in a schema the API does not expose, so they can't
-- be called directly over the network.
create schema private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- households
-- ---------------------------------------------------------------------------
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.households enable row level security;

-- ---------------------------------------------------------------------------
-- household_members
-- ---------------------------------------------------------------------------
create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id),
  -- A person belongs to at most one household.
  unique (user_id)
);

alter table public.household_members enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  -- IANA timezone name, used to decide what "today" is for this person.
  timezone text not null default 'America/Los_Angeles',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Reject timezone names Postgres doesn't know, such as typos.
create function private.check_profile_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown timezone' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_check_timezone
before insert or update of timezone on public.profiles
for each row execute function private.check_profile_timezone();

-- ---------------------------------------------------------------------------
-- Helper: the signed-in user's household
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER lets policies look up membership without the
-- household_members policy calling itself in a loop. It only ever returns the
-- caller's own household id.
create function private.my_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id
  from public.household_members
  where user_id = (select auth.uid())
$$;

revoke execute on function private.my_household_id() from public, anon;
grant execute on function private.my_household_id() to authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges
-- ---------------------------------------------------------------------------
-- Supabase grants broad table privileges to the API roles by default. Narrow
-- them so the database refuses anything the app doesn't need, on top of RLS.
revoke all on public.households, public.household_members, public.profiles from anon, authenticated;

-- The secret key (service_role) is used only by the setup script and tests.
grant select, insert, update, delete on public.households, public.household_members, public.profiles to service_role;

grant select on public.households, public.household_members, public.profiles to authenticated;
-- Only these profile columns can be changed, and only by their owner (policy below).
grant update (display_name, timezone) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------
create policy "Members can see their household"
on public.households for select
to authenticated
using (id = (select private.my_household_id()));

create policy "Members can see their household's members"
on public.household_members for select
to authenticated
using (household_id = (select private.my_household_id()));

create policy "Members can see profiles in their household"
on public.profiles for select
to authenticated
using (
  id = (select auth.uid())
  or id in (
    select user_id
    from public.household_members
    where household_id = (select private.my_household_id())
  )
);

create policy "People can edit their own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));
