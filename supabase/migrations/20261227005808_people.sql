-- M2: people. Contacts, important dates, notes and gift ideas.
--
-- Privacy model (SPEC.md section 3):
--   * Contacts, notes and gift ideas each have an owner and a visibility.
--   * You can see an item if you own it, or if it is shared and the contact it
--     belongs to is visible to you. Important dates follow their contact.
--   * A shared contact can be edited by both partners. Only the owner can
--     change its visibility or delete it.
--   * Notes and gift ideas can be edited only by their owner.
--   * Gift ideas for your partner are always private.
--   * Never reveal that a private item exists, including through errors.
-- RLS is turned on for every table here.

create type public.visibility as enum ('private', 'shared');
create type public.date_kind as enum ('birthday', 'anniversary', 'other');

-- Keeps updated_at current on edits.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- contacts
-- ---------------------------------------------------------------------------
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  visibility public.visibility not null default 'private',
  name text not null check (char_length(name) between 1 and 120),
  relationship text check (char_length(relationship) <= 80),
  phone text check (char_length(phone) <= 40),
  email text check (char_length(email) <= 200),
  address text check (char_length(address) <= 500),
  -- Set only for the contact that stands for a household member (created
  -- automatically). Gift ideas on your partner's contact are always private.
  represents_user_id uuid unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A household member's own contact is always shared.
  check (represents_user_id is null or visibility = 'shared')
);

alter table public.contacts enable row level security;

create index contacts_household_id_idx on public.contacts (household_id);

create trigger contacts_set_updated_at
before update on public.contacts
for each row execute function private.set_updated_at();

-- True if the signed-in user can see this contact. SECURITY DEFINER so the
-- child tables' policies and triggers can check it without RLS getting in the
-- way. It only answers for the caller, about their own household.
create function private.can_see_contact(target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.contacts c
    where c.id = target_id
      and c.household_id = private.my_household_id()
      and (c.owner_id = (select auth.uid()) or c.visibility = 'shared')
  )
$$;

revoke execute on function private.can_see_contact(uuid) from public, anon;
grant execute on function private.can_see_contact(uuid) to authenticated;

-- Only the owner can change a contact's visibility.
create function private.contacts_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and new.visibility is distinct from old.visibility
     and old.owner_id <> (select auth.uid()) then
    raise exception 'Only the person who added this contact can change who sees it'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger contacts_guard_update
before update on public.contacts
for each row execute function private.contacts_guard_update();

-- ---------------------------------------------------------------------------
-- important_dates (visibility follows the contact)
-- ---------------------------------------------------------------------------
-- True if month/day/year make a real calendar date. With no year, Feb 29 is
-- allowed (2000 was a leap year).
create function private.is_valid_month_day(m int, d int, y int)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  perform pg_catalog.make_date(coalesce(y, 2000), m, d);
  return true;
exception when others then
  return false;
end;
$$;

create table public.important_dates (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  kind public.date_kind not null,
  label text check (char_length(label) <= 80),
  -- Date-only, stored as numbers: never a timestamp, never timezone-shifted.
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  year smallint check (year between 1900 and 2100),
  created_at timestamptz not null default now(),
  check (private.is_valid_month_day(month, day, year))
);

alter table public.important_dates enable row level security;

create index important_dates_contact_id_idx on public.important_dates (contact_id);

-- ---------------------------------------------------------------------------
-- notes
-- ---------------------------------------------------------------------------
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  visibility public.visibility not null default 'private',
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notes enable row level security;

create index notes_contact_id_idx on public.notes (contact_id);

create trigger notes_set_updated_at
before update on public.notes
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- gift_ideas
-- ---------------------------------------------------------------------------
create table public.gift_ideas (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  -- No default: the person adding it must choose.
  visibility public.visibility not null,
  idea text not null check (char_length(idea) between 1 and 200),
  link text check (char_length(link) <= 2000 and link ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.gift_ideas enable row level security;

create index gift_ideas_contact_id_idx on public.gift_ideas (contact_id);

create trigger gift_ideas_set_updated_at
before update on public.gift_ideas
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Child-row checks (dates, notes, gift ideas)
-- ---------------------------------------------------------------------------
-- Runs BEFORE the foreign key check, so attaching to a contact you can't see
-- and attaching to a contact that doesn't exist give the SAME error. Otherwise
-- the difference would reveal that a private contact exists.
create function private.assert_contact_usable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Scripts using the secret key have no signed-in user; they are trusted.
  if (select auth.uid()) is null then
    return new;
  end if;
  if not private.can_see_contact(new.contact_id) then
    raise exception 'Contact not found' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

-- Triggers fire in name order: the "a_" check runs first.
create trigger a_contact_usable
before insert on public.important_dates
for each row execute function private.assert_contact_usable();

create trigger a_contact_usable
before insert on public.notes
for each row execute function private.assert_contact_usable();

create trigger a_contact_usable
before insert on public.gift_ideas
for each row execute function private.assert_contact_usable();

-- Gift ideas for your partner are always private, whoever writes the row.
create function private.enforce_partner_gift_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  represented uuid;
begin
  select represents_user_id into represented
  from public.contacts
  where id = new.contact_id;

  if represented is not null
     and represented <> new.owner_id
     and new.visibility <> 'private' then
    raise exception 'Gift ideas for your partner are always private'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger b_partner_gift_private
before insert or update of visibility on public.gift_ideas
for each row execute function private.enforce_partner_gift_private();

-- ---------------------------------------------------------------------------
-- Household members get a shared contact of their own
-- ---------------------------------------------------------------------------
create function private.create_member_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.contacts (household_id, owner_id, visibility, name, represents_user_id)
  select new.household_id, new.user_id, 'shared', p.display_name, new.user_id
  from public.profiles p
  where p.id = new.user_id
  on conflict (represents_user_id) do nothing;
  return new;
end;
$$;

create trigger create_member_contact
after insert on public.household_members
for each row execute function private.create_member_contact();

-- Existing members (the hosted household from M1) get theirs now.
insert into public.contacts (household_id, owner_id, visibility, name, represents_user_id)
select m.household_id, m.user_id, 'shared', p.display_name, m.user_id
from public.household_members m
join public.profiles p on p.id = m.user_id
on conflict (represents_user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Deleting a contact
-- ---------------------------------------------------------------------------
-- Contacts are deleted only through this function, never directly.
-- If the other partner has notes or gift ideas on the contact, it is handed
-- over to them as their private contact (with its dates), and the caller's own
-- notes and gift ideas on it are removed. Either way the caller sees the same
-- result, so they learn nothing about the other partner's private items.
create function public.delete_contact(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  c public.contacts%rowtype;
  heir uuid;
begin
  select * into c
  from public.contacts
  where id = target_id
    and household_id = private.my_household_id()
    and (owner_id = me or visibility = 'shared')
  for update;

  -- Same error for "doesn't exist" and "private to someone else".
  if not found then
    raise exception 'Contact not found' using errcode = 'P0002';
  end if;
  if c.owner_id <> me then
    raise exception 'Only the person who added this contact can delete it'
      using errcode = '42501';
  end if;
  if c.represents_user_id is not null then
    raise exception 'This contact can''t be deleted' using errcode = '42501';
  end if;

  select o.owner_id into heir
  from (
    select n.owner_id from public.notes n where n.contact_id = c.id and n.owner_id <> me
    union
    select g.owner_id from public.gift_ideas g where g.contact_id = c.id and g.owner_id <> me
  ) o
  limit 1;

  if heir is null then
    delete from public.contacts where id = c.id;
  else
    delete from public.notes where contact_id = c.id and owner_id = me;
    delete from public.gift_ideas where contact_id = c.id and owner_id = me;
    update public.contacts
    set owner_id = heir, visibility = 'private'
    where id = c.id;
  end if;
end;
$$;

revoke execute on function public.delete_contact(uuid) from public, anon;
grant execute on function public.delete_contact(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges
-- ---------------------------------------------------------------------------
-- Nothing is granted automatically on this project; grant only what's needed.
grant select, insert, update, delete
  on public.contacts, public.important_dates, public.notes, public.gift_ideas
  to service_role;

grant select on public.contacts, public.important_dates, public.notes, public.gift_ideas
  to authenticated;

-- Owner and household are always set by the database, never by the user.
grant insert (name, relationship, phone, email, address, visibility) on public.contacts to authenticated;
grant update (name, relationship, phone, email, address, visibility) on public.contacts to authenticated;
-- No DELETE on contacts: use delete_contact().

grant insert (contact_id, kind, label, month, day, year) on public.important_dates to authenticated;
grant update (kind, label, month, day, year) on public.important_dates to authenticated;
grant delete on public.important_dates to authenticated;

grant insert (contact_id, body, visibility) on public.notes to authenticated;
grant update (body, visibility) on public.notes to authenticated;
grant delete on public.notes to authenticated;

grant insert (contact_id, idea, link, visibility) on public.gift_ideas to authenticated;
grant update (idea, link, visibility) on public.gift_ideas to authenticated;
grant delete on public.gift_ideas to authenticated;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- contacts: visible if mine, or shared, within my household.
create policy "See own and shared contacts"
on public.contacts for select
to authenticated
using (
  household_id = (select private.my_household_id())
  and (owner_id = (select auth.uid()) or visibility = 'shared')
);

create policy "Add contacts to own household"
on public.contacts for insert
to authenticated
with check (
  household_id = (select private.my_household_id())
  and owner_id = (select auth.uid())
);

-- Both partners can edit a shared contact; only the owner can edit a private
-- one. (Visibility changes are limited to the owner by a trigger.)
create policy "Edit own and shared contacts"
on public.contacts for update
to authenticated
using (
  household_id = (select private.my_household_id())
  and (owner_id = (select auth.uid()) or visibility = 'shared')
)
with check (
  household_id = (select private.my_household_id())
  and (owner_id = (select auth.uid()) or visibility = 'shared')
);

-- important_dates: anyone who can see the contact can see and edit its dates.
create policy "See dates of visible contacts"
on public.important_dates for select
to authenticated
using ((select private.can_see_contact(contact_id)));

create policy "Add dates to visible contacts"
on public.important_dates for insert
to authenticated
with check ((select private.can_see_contact(contact_id)));

create policy "Edit dates of visible contacts"
on public.important_dates for update
to authenticated
using ((select private.can_see_contact(contact_id)))
with check ((select private.can_see_contact(contact_id)));

create policy "Delete dates of visible contacts"
on public.important_dates for delete
to authenticated
using ((select private.can_see_contact(contact_id)));

-- notes: mine, or shared on a contact I can see. Only the owner edits.
create policy "See own notes and shared notes on visible contacts"
on public.notes for select
to authenticated
using (
  owner_id = (select auth.uid())
  or (visibility = 'shared' and (select private.can_see_contact(contact_id)))
);

create policy "Add notes to visible contacts"
on public.notes for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (select private.can_see_contact(contact_id))
);

create policy "Edit own notes"
on public.notes for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Delete own notes"
on public.notes for delete
to authenticated
using (owner_id = (select auth.uid()));

-- gift_ideas: same rules as notes.
create policy "See own gift ideas and shared ones on visible contacts"
on public.gift_ideas for select
to authenticated
using (
  owner_id = (select auth.uid())
  or (visibility = 'shared' and (select private.can_see_contact(contact_id)))
);

create policy "Add gift ideas to visible contacts"
on public.gift_ideas for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (select private.can_see_contact(contact_id))
);

create policy "Edit own gift ideas"
on public.gift_ideas for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Delete own gift ideas"
on public.gift_ideas for delete
to authenticated
using (owner_id = (select auth.uid()));
