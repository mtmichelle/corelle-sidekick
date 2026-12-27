-- M3: occasions, timelines and tasks.
--
--   template      reusable checklist with timing ("Buy gift, 14 days before")
--   occasion      something to prepare for: a person's date, a holiday, an event
--   occasion_step this occasion's changes to its template's steps (on/off, title, days)
--   occurrence    one occasion in one year (or the single date of an event)
--   task          one step for one occurrence, with a real due date; or a task
--                 someone added by hand
--
-- Rules (SPEC.md 4.2 and 4.3):
--   * Generation is safe to run repeatedly: one task per occurrence + step.
--   * Tasks are created once their due date is within 90 days.
--   * A step already past when first created shows as "do now", due today.
--   * Date changes move unfinished tasks; done and hand-edited tasks stay.
--   * Deleting an occasion removes its unfinished tasks, keeps finished ones.
--   * Template and step changes affect only tasks not yet created, unless
--     "apply now" is used.
--   * Each year can be celebrated on another day ("celebrate on"); its tasks
--     count back from that day. The official date is kept.
--   * Feb 29 falls on Feb 28 in other years, or Mar 1 if chosen per date.
--   * Holiday dates are computed by rule or typed in, then confirmed per year.
--     Nothing is guessed.
--   * A private task can't be assigned to anyone but its owner.
--   * Planning for your partner's dates is always private.
-- RLS is turned on for every table here.

create type public.occasion_kind as enum ('date', 'holiday', 'event');
create type public.holiday_rule as enum ('fixed', 'nth_weekday', 'easter', 'manual');
create type public.task_status as enum ('todo', 'done', 'skipped');
create type public.leap_day_rule as enum ('feb28', 'mar1');

alter table public.important_dates
  add column leap_day_rule public.leap_day_rule not null default 'feb28';
grant insert (leap_day_rule), update (leap_day_rule) on public.important_dates to authenticated;

-- ===========================================================================
-- Date helpers (pure functions)
-- ===========================================================================

-- month/day in a given year. Feb 29 in a non-leap year follows the rule.
create function private.month_day_in_year(m int, d int, y int, leap public.leap_day_rule)
returns date
language plpgsql
immutable
set search_path = ''
as $$
begin
  if m = 2 and d = 29
     and not ((y % 4 = 0 and y % 100 <> 0) or y % 400 = 0) then
    return case when leap = 'mar1' then pg_catalog.make_date(y, 3, 1)
                else pg_catalog.make_date(y, 2, 28) end;
  end if;
  return pg_catalog.make_date(y, m, d);
end;
$$;

-- The nth weekday of a month (weekday 0 = Sunday). nth = -1 means the last.
create function private.nth_weekday(y int, m int, weekday int, nth int)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  first_day date := pg_catalog.make_date(y, m, 1);
  last_day date := (first_day + interval '1 month' - interval '1 day')::date;
  result date;
begin
  if nth = -1 then
    return last_day - ((extract(dow from last_day)::int - weekday + 7) % 7);
  end if;
  result := first_day + ((weekday - extract(dow from first_day)::int + 7) % 7) + (nth - 1) * 7;
  if extract(month from result) <> m then
    return null; -- e.g. a 5th Sunday that doesn't exist
  end if;
  return result;
end;
$$;

-- Western (Gregorian) Easter Sunday: the standard "anonymous Gregorian" algorithm.
create function private.easter(y int)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  a int := y % 19;
  b int := y / 100;
  c int := y % 100;
  d int := b / 4;
  e int := b % 4;
  f int := (b + 8) / 25;
  g int := (b - f + 1) / 3;
  h int := (19 * a + b - d - g + 15) % 30;
  i int := c / 4;
  k int := c % 4;
  l int := (32 + 2 * e + 2 * i - h - k) % 7;
  m int := (a + 11 * h + 22 * l) / 451;
begin
  return pg_catalog.make_date(y, (h + l - 7 * m + 114) / 31, ((h + l - 7 * m + 114) % 31) + 1);
end;
$$;

-- A holiday's date in a year, or null if it has to be typed in ('manual').
create function private.holiday_date(
  rule public.holiday_rule, m int, d int, weekday int, nth int, y int
)
returns date
language sql
immutable
set search_path = ''
as $$
  select case rule
    when 'fixed' then pg_catalog.make_date(y, m, d)
    when 'nth_weekday' then private.nth_weekday(y, m, weekday, nth)
    when 'easter' then private.easter(y)
    else null
  end
$$;

-- "Today" for a person, in their own timezone.
create function private.local_today(person uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select timezone from public.profiles where id = person),
    'America/Los_Angeles'
  ))::date
$$;

revoke execute on function private.local_today(uuid) from public, anon, authenticated;

-- ===========================================================================
-- templates, template_steps (shared by the household)
-- ===========================================================================
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.templates enable row level security;

create table public.template_steps (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  -- Days before the occasion. 0 = on the day.
  offset_days int not null check (offset_days between 0 and 300),
  position int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.template_steps enable row level security;

create index template_steps_template_id_idx on public.template_steps (template_id);

-- ===========================================================================
-- occasions
-- ===========================================================================
create table public.occasions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  visibility public.visibility not null default 'private',
  kind public.occasion_kind not null,
  title text not null check (char_length(title) between 1 and 120),
  template_id uuid references public.templates (id) on delete set null,
  -- kind = 'date': a person's important date, repeating every year.
  important_date_id uuid references public.important_dates (id) on delete set null,
  -- kind = 'event': a single date.
  event_date date,
  -- kind = 'holiday': how its date is worked out.
  holiday_rule public.holiday_rule,
  rule_month smallint check (rule_month between 1 and 12),
  rule_day smallint check (rule_day between 1 and 31),
  rule_weekday smallint check (rule_weekday between 0 and 6),
  rule_nth smallint check (rule_nth in (-1, 1, 2, 3, 4, 5)),
  -- Part of "our usual holidays", ticked by default when setting up a year.
  in_usual_list boolean not null default false,
  -- Who the generated tasks are for. Null = both partners.
  default_assignee_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, default_assignee_id)
    references public.household_members (household_id, user_id),
  check (kind <> 'event' or event_date is not null),
  check (kind <> 'holiday' or holiday_rule is not null),
  check (holiday_rule is distinct from 'fixed'
         or private.is_valid_month_day(rule_month, rule_day, null)),
  check (holiday_rule is distinct from 'nth_weekday'
         or (rule_month is not null and rule_weekday is not null and rule_nth is not null))
);

alter table public.occasions enable row level security;

create index occasions_household_id_idx on public.occasions (household_id);
create index occasions_important_date_id_idx on public.occasions (important_date_id);

create trigger occasions_set_updated_at
before update on public.occasions
for each row execute function private.set_updated_at();

-- True if the signed-in user can see this occasion: theirs or shared, in
-- their household, and (for a person's date) on a contact they can see.
create function private.can_see_occasion(target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.occasions o
    where o.id = target_id
      and o.household_id = private.my_household_id()
      and (o.owner_id = (select auth.uid()) or o.visibility = 'shared')
      and (
        o.important_date_id is null
        or exists (
          select 1 from public.important_dates d
          where d.id = o.important_date_id
            and private.can_see_contact(d.contact_id)
        )
      )
  )
$$;

revoke execute on function private.can_see_occasion(uuid) from public, anon;
grant execute on function private.can_see_occasion(uuid) to authenticated;

-- Before saving an occasion:
--   * a person's date must be one the user can see (same error as a missing one)
--   * dates of a private contact, or of your partner, are always planned privately
--   * a private occasion's tasks are always for its owner
--   * only the owner can change visibility
create function private.occasions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  c record;
begin
  if tg_op = 'UPDATE' and me is not null
     and new.visibility is distinct from old.visibility
     and old.owner_id <> me then
    raise exception 'Only the person who added this can change who sees it'
      using errcode = '42501';
  end if;

  if new.important_date_id is not null then
    if tg_op = 'INSERT' and me is not null then
      if not exists (
        select 1 from public.important_dates d
        where d.id = new.important_date_id and private.can_see_contact(d.contact_id)
      ) then
        raise exception 'Date not found' using errcode = 'P0002';
      end if;
    end if;

    select ct.visibility, ct.represents_user_id into c
    from public.important_dates d
    join public.contacts ct on ct.id = d.contact_id
    where d.id = new.important_date_id;

    if c.visibility = 'private'
       or (c.represents_user_id is not null and c.represents_user_id <> new.owner_id) then
      new.visibility := 'private';
    end if;
  end if;

  if new.visibility = 'private' then
    new.default_assignee_id := new.owner_id;
  end if;
  return new;
end;
$$;

create trigger occasions_guard
before insert or update on public.occasions
for each row execute function private.occasions_guard();

-- ===========================================================================
-- occasion_steps: this occasion's changes to its template's steps
-- ===========================================================================
create table public.occasion_steps (
  occasion_id uuid not null references public.occasions (id) on delete cascade,
  template_step_id uuid not null references public.template_steps (id) on delete cascade,
  enabled boolean not null default true,
  -- Null = use the template's title / days.
  title text check (char_length(title) between 1 and 120),
  offset_days int check (offset_days between 0 and 300),
  primary key (occasion_id, template_step_id)
);

alter table public.occasion_steps enable row level security;

-- The steps an occasion actually uses: its template's steps with the
-- occasion's changes applied, skipping steps turned off.
create function private.effective_steps(target_id uuid)
returns table (template_step_id uuid, title text, offset_days int, step_position int)
language sql
stable
security definer
set search_path = ''
as $$
  select ts.id, coalesce(os.title, ts.title), coalesce(os.offset_days, ts.offset_days), ts.position
  from public.occasions o
  join public.template_steps ts on ts.template_id = o.template_id
  left join public.occasion_steps os
    on os.occasion_id = o.id and os.template_step_id = ts.id
  where o.id = target_id
    and coalesce(os.enabled, true)
$$;

revoke execute on function private.effective_steps(uuid) from public, anon, authenticated;

-- ===========================================================================
-- occurrences, holiday_years
-- ===========================================================================
create table public.occurrences (
  id uuid primary key default gen_random_uuid(),
  occasion_id uuid not null references public.occasions (id) on delete cascade,
  -- The year for repeating occasions and holidays; 0 for a one-off event.
  cycle int not null,
  -- The official date (the birthday, the holiday).
  date date not null,
  -- The day we'll celebrate instead, if different. Tasks count back from it.
  celebrate_on date,
  created_at timestamptz not null default now(),
  unique (occasion_id, cycle)
);

alter table public.occurrences enable row level security;

-- Years whose holidays have been set up and confirmed.
create table public.holiday_years (
  household_id uuid not null references public.households (id) on delete cascade,
  year int not null check (year between 2000 and 2100),
  confirmed_at timestamptz not null default now(),
  primary key (household_id, year)
);

alter table public.holiday_years enable row level security;

-- ===========================================================================
-- tasks
-- ===========================================================================
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  visibility public.visibility not null default 'private',
  title text not null check (char_length(title) between 1 and 200),
  -- Free text (phone numbers, ideas...). Same visibility as the task. Editing
  -- it doesn't count as "edited by hand".
  notes text check (char_length(notes) between 1 and 2000),
  due_date date not null,
  status public.task_status not null default 'todo',
  completed_at timestamptz,
  -- Hidden from lists until this date. The due date doesn't change.
  snoozed_until date,
  -- Null = both partners.
  assignee_id uuid,
  -- Optional person, for tasks added by hand.
  contact_id uuid references public.contacts (id) on delete set null,
  -- Set for generated tasks.
  occasion_id uuid references public.occasions (id) on delete set null,
  occurrence_id uuid references public.occurrences (id) on delete set null,
  template_step_id uuid references public.template_steps (id) on delete set null,
  -- The step's days-before when the task was created. Date changes move the
  -- task by this; template changes don't, unless "apply now".
  offset_days int,
  -- Created after its due date had passed: shown as "do now", due today.
  do_now boolean not null default false,
  -- Title or due date changed by hand: generation leaves it alone.
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (occurrence_id, template_step_id),
  foreign key (household_id, assignee_id)
    references public.household_members (household_id, user_id),
  -- A private task is only ever for its owner.
  check (visibility = 'shared' or assignee_id = owner_id)
);

alter table public.tasks enable row level security;

create index tasks_household_due_idx on public.tasks (household_id, due_date);
create index tasks_occasion_id_idx on public.tasks (occasion_id);
create index tasks_occurrence_id_idx on public.tasks (occurrence_id);

-- Before saving a task (as a signed-in user):
--   * the linked person must be one they can see (same error as a missing one)
--   * a private task is assigned to its owner
--   * only the owner can change visibility
--   * changing the title or due date marks it as edited by hand
--   * finishing it records when
create function private.tasks_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is not null then
    if new.contact_id is not null
       and (tg_op = 'INSERT' or new.contact_id is distinct from old.contact_id)
       and not private.can_see_contact(new.contact_id) then
      raise exception 'Contact not found' using errcode = 'P0002';
    end if;

    if tg_op = 'UPDATE' then
      if new.visibility is distinct from old.visibility and old.owner_id <> me then
        raise exception 'Only the person who added this can change who sees it'
          using errcode = '42501';
      end if;
      if new.title is distinct from old.title or new.due_date is distinct from old.due_date then
        new.edited := true;
        new.do_now := false;
      end if;
    end if;
  end if;

  if new.visibility = 'private' and new.assignee_id is null then
    new.assignee_id := new.owner_id;
  end if;

  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.completed_at := case when new.status = 'todo' then null else now() end;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger tasks_guard
before insert or update on public.tasks
for each row execute function private.tasks_guard();

-- ===========================================================================
-- Generation
-- ===========================================================================

-- Removes an occasion's unfinished tasks and marks it deleted. Finished
-- tasks stay as history.
create function private.retire_occasion(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.occasions set deleted_at = now()
  where id = target_id and deleted_at is null;
  delete from public.tasks where occasion_id = target_id and status = 'todo';
end;
$$;

revoke execute on function private.retire_occasion(uuid) from public, anon, authenticated;

-- Moves an occurrence's unfinished, untouched tasks to match its celebration
-- day. If that day has passed, they no longer apply and are removed.
create function private.reschedule(target_occurrence uuid, t date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  day date;
begin
  select coalesce(celebrate_on, date) into day
  from public.occurrences where id = target_occurrence;
  if day < t then
    delete from public.tasks
    where occurrence_id = target_occurrence and status = 'todo' and not edited;
  else
    update public.tasks
    set due_date = greatest(day - offset_days, t),
        do_now = (day - offset_days) < t
    where occurrence_id = target_occurrence and status = 'todo' and not edited
      and offset_days is not null;
  end if;
end;
$$;

revoke execute on function private.reschedule(uuid, date) from public, anon, authenticated;

-- Creates missing occurrences and tasks for a household, and moves tasks
-- whose occurrence date changed. Safe to run any number of times.
-- as_of = null: each occasion uses its owner's local "today".
create function private.generate(target_household uuid, as_of date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o record;
  occ record;
  s record;
  t date;
  horizon date;
  max_offset int;
  expected date;
  y int;
  due date;
begin
  for o in
    select oc.*, d.month as d_month, d.day as d_day, d.leap_day_rule as d_leap
    from public.occasions oc
    left join public.important_dates d on d.id = oc.important_date_id
    where oc.household_id = target_household
      and oc.deleted_at is null
  loop
    t := coalesce(as_of, private.local_today(o.owner_id));
    horizon := t + 90;
    select coalesce(max(es.offset_days), 0) into max_offset
    from private.effective_steps(o.id) es;

    -- 1. Upcoming occurrences whose date changed: move them and their
    --    unfinished, untouched tasks. (Holiday dates are confirmed by hand.)
    --    A "celebrate on" day the user chose stays as it is.
    if o.kind in ('date', 'event') then
      for occ in
        select * from public.occurrences
        where occasion_id = o.id and coalesce(celebrate_on, date) >= t
      loop
        expected := case
          when o.kind = 'event' then o.event_date
          when o.d_month is not null then private.month_day_in_year(o.d_month, o.d_day, occ.cycle, o.d_leap)
        end;
        if expected is not null and expected <> occ.date then
          update public.occurrences set date = expected where id = occ.id;
          if occ.celebrate_on is null then
            perform private.reschedule(occ.id, t);
          end if;
        end if;
      end loop;
    end if;

    -- 2. Missing occurrences: upcoming, with a step due within 90 days.
    if o.kind = 'date' and o.d_month is not null then
      for y in extract(year from t)::int .. extract(year from t)::int + 2 loop
        expected := private.month_day_in_year(o.d_month, o.d_day, y, o.d_leap);
        if expected >= t and expected - max_offset <= horizon then
          insert into public.occurrences (occasion_id, cycle, date)
          values (o.id, y, expected)
          on conflict (occasion_id, cycle) do nothing;
        end if;
      end loop;
    elsif o.kind = 'event' then
      if o.event_date >= t and o.event_date - max_offset <= horizon then
        insert into public.occurrences (occasion_id, cycle, date)
        values (o.id, 0, o.event_date)
        on conflict (occasion_id, cycle) do nothing;
      end if;
    end if;

    -- 3. Missing tasks for upcoming occurrences, once due within 90 days.
    --    A step already past when first created is "do now", due today.
    for occ in
      select * from public.occurrences
      where occasion_id = o.id and coalesce(celebrate_on, date) >= t
    loop
      for s in select * from private.effective_steps(o.id) loop
        due := coalesce(occ.celebrate_on, occ.date) - s.offset_days;
        if due <= horizon then
          insert into public.tasks (
            household_id, owner_id, visibility, title, due_date, assignee_id,
            occasion_id, occurrence_id, template_step_id, offset_days, do_now
          )
          values (
            o.household_id, o.owner_id, o.visibility, s.title, greatest(due, t),
            case when o.visibility = 'private' then o.owner_id else o.default_assignee_id end,
            o.id, occ.id, s.template_step_id, s.offset_days, due < t
          )
          on conflict (occurrence_id, template_step_id) do nothing;
        end if;
      end loop;
    end loop;
  end loop;
end;
$$;

revoke execute on function private.generate(uuid, date) from public, anon, authenticated;

-- Applies the occasion's current steps to its unfinished, untouched tasks for
-- upcoming occurrences ("apply now"), then fills in anything missing.
create function private.apply_steps(target_id uuid, as_of date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.occasions%rowtype;
  t date;
begin
  select * into o from public.occasions where id = target_id and deleted_at is null;
  if not found then
    return;
  end if;
  t := coalesce(as_of, private.local_today(o.owner_id));

  -- Steps that were turned off or removed.
  delete from public.tasks tk
  using public.occurrences occ
  where tk.occurrence_id = occ.id
    and occ.occasion_id = o.id and coalesce(occ.celebrate_on, occ.date) >= t
    and tk.status = 'todo' and not tk.edited
    and (tk.template_step_id is null
         or tk.template_step_id not in (select es.template_step_id from private.effective_steps(o.id) es));

  -- Steps whose title or days changed.
  update public.tasks tk
  set title = es.title,
      offset_days = es.offset_days,
      due_date = greatest(coalesce(occ.celebrate_on, occ.date) - es.offset_days, t),
      do_now = (coalesce(occ.celebrate_on, occ.date) - es.offset_days) < t
  from public.occurrences occ, private.effective_steps(o.id) es
  where tk.occurrence_id = occ.id
    and occ.occasion_id = o.id and coalesce(occ.celebrate_on, occ.date) >= t
    and tk.template_step_id = es.template_step_id
    and tk.status = 'todo' and not tk.edited;

  perform private.generate(o.household_id, as_of);
end;
$$;

revoke execute on function private.apply_steps(uuid, date) from public, anon, authenticated;

-- ===========================================================================
-- Functions the app calls
-- ===========================================================================

-- Run generation for the signed-in user's household.
create function public.generate_tasks()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hh uuid := private.my_household_id();
begin
  if hh is not null then
    perform private.generate(hh, null);
  end if;
end;
$$;

revoke execute on function public.generate_tasks() from public, anon;
grant execute on function public.generate_tasks() to authenticated;

-- Same, with a fixed "today". For tests and scheduled jobs (secret key only).
create function public.generate_tasks_as_of(target_household uuid, as_of date)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.generate(target_household, as_of)
$$;

revoke execute on function public.generate_tasks_as_of(uuid, date) from public, anon, authenticated;
grant execute on function public.generate_tasks_as_of(uuid, date) to service_role;

-- "Apply now" for one occasion the user can see.
create function public.apply_steps_now(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_see_occasion(target_id) then
    raise exception 'Occasion not found' using errcode = 'P0002';
  end if;
  perform private.apply_steps(target_id, null);
end;
$$;

revoke execute on function public.apply_steps_now(uuid) from public, anon;
grant execute on function public.apply_steps_now(uuid) to authenticated;

create function public.apply_steps_now_as_of(target_id uuid, as_of date)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.apply_steps(target_id, as_of)
$$;

revoke execute on function public.apply_steps_now_as_of(uuid, date) from public, anon, authenticated;
grant execute on function public.apply_steps_now_as_of(uuid, date) to service_role;

-- "Apply now" for every occasion the user can see that uses a template.
create function public.apply_template_now(target_template uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o record;
begin
  for o in
    select id from public.occasions
    where template_id = target_template
      and household_id = private.my_household_id()
      and deleted_at is null
  loop
    if private.can_see_occasion(o.id) then
      perform private.apply_steps(o.id, null);
    end if;
  end loop;
end;
$$;

revoke execute on function public.apply_template_now(uuid) from public, anon;
grant execute on function public.apply_template_now(uuid) to authenticated;

-- Delete an occasion (owner only): unfinished tasks go, finished ones stay.
create function public.delete_occasion(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.occasions%rowtype;
begin
  select * into o from public.occasions
  where id = target_id and deleted_at is null;
  if not found or not private.can_see_occasion(target_id) then
    raise exception 'Occasion not found' using errcode = 'P0002';
  end if;
  if o.owner_id <> (select auth.uid()) then
    raise exception 'Only the person who added this can delete it' using errcode = '42501';
  end if;
  perform private.retire_occasion(target_id);
end;
$$;

revoke execute on function public.delete_occasion(uuid) from public, anon;
grant execute on function public.delete_occasion(uuid) to authenticated;

-- The household's holidays with their date in a year, for the setup screen.
-- suggested_date is null for holidays whose date has to be typed in.
create function public.holiday_dates(target_year int)
returns table (
  occasion_id uuid,
  title text,
  holiday_rule public.holiday_rule,
  in_usual_list boolean,
  suggested_date date,
  set_up boolean,
  occurrence_id uuid,
  planned_date date,
  celebrate_on date
)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.id, o.title, o.holiday_rule, o.in_usual_list,
         private.holiday_date(o.holiday_rule, o.rule_month, o.rule_day, o.rule_weekday, o.rule_nth, target_year),
         occ.id is not null, occ.id, occ.date, occ.celebrate_on
  from public.occasions o
  left join public.occurrences occ on occ.occasion_id = o.id and occ.cycle = target_year
  where o.kind = 'holiday' and o.deleted_at is null
  order by 5 nulls last, o.title
$$;

revoke execute on function public.holiday_dates(int) from public, anon;
grant execute on function public.holiday_dates(int) to authenticated;

-- A "celebrate on" day must be within 60 days of the official date (catches typos).
create function private.check_celebration_day(official date, celebrate_on date)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if celebrate_on is not null and abs(celebrate_on - official) > 60 then
    raise exception 'Choose a day within 60 days of the date' using errcode = '22023';
  end if;
end;
$$;

-- private: add one holiday to a year. Computed dates are always recalculated
-- here; a typed-in date is accepted only for 'manual' holidays and must be in
-- that year. celebrate_on is optional.
create function private.add_holiday(target_id uuid, target_year int, typed_date date, celebrate_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.occasions%rowtype;
  confirmed date;
begin
  select * into o from public.occasions
  where id = target_id and kind = 'holiday' and deleted_at is null;
  if not found or not private.can_see_occasion(target_id) then
    raise exception 'Holiday not found' using errcode = 'P0002';
  end if;

  confirmed := private.holiday_date(o.holiday_rule, o.rule_month, o.rule_day, o.rule_weekday, o.rule_nth, target_year);
  if confirmed is null then
    if typed_date is null or extract(year from typed_date) <> target_year then
      raise exception 'Enter a date in % for %', target_year, o.title using errcode = '22023';
    end if;
    confirmed := typed_date;
  end if;
  perform private.check_celebration_day(confirmed, celebrate_on);

  insert into public.occurrences (occasion_id, cycle, date, celebrate_on)
  values (o.id, target_year, confirmed, celebrate_on)
  on conflict (occasion_id, cycle) do nothing;
end;
$$;

revoke execute on function private.add_holiday(uuid, int, date, date) from public, anon, authenticated;

-- Confirm a year's holidays.
-- picks: [{"occasion_id": "...", "date": "2027-02-01"?, "celebrate_on": "2027-02-13"?}]
-- ("date" only for holidays typed in by hand). Marks the year as set up.
create function public.set_up_holiday_year(target_year int, picks jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hh uuid := private.my_household_id();
  pick jsonb;
begin
  if hh is null then
    raise exception 'Not in a household' using errcode = '42501';
  end if;
  if target_year not between 2000 and 2100 then
    raise exception 'Choose a year between 2000 and 2100' using errcode = '22023';
  end if;
  for pick in select * from jsonb_array_elements(coalesce(picks, '[]'::jsonb)) loop
    perform private.add_holiday(
      (pick ->> 'occasion_id')::uuid,
      target_year,
      (pick ->> 'date')::date,
      (pick ->> 'celebrate_on')::date
    );
  end loop;
  insert into public.holiday_years (household_id, year)
  values (hh, target_year)
  on conflict do nothing;
end;
$$;

revoke execute on function public.set_up_holiday_year(int, jsonb) from public, anon;
grant execute on function public.set_up_holiday_year(int, jsonb) to authenticated;

-- Add one more holiday to a year that's already set up.
create function public.add_holiday_to_year(
  target_id uuid, target_year int, typed_date date default null, celebrate_on date default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.add_holiday(target_id, target_year, typed_date, celebrate_on)
$$;

revoke execute on function public.add_holiday_to_year(uuid, int, date, date) from public, anon;
grant execute on function public.add_holiday_to_year(uuid, int, date, date) to authenticated;

-- private: set or clear (null) the day one occurrence is celebrated, and move
-- its unfinished, untouched tasks to match.
create function private.set_celebration_day(target_occurrence uuid, celebrate_on date, as_of date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  occ public.occurrences%rowtype;
  o public.occasions%rowtype;
begin
  select * into occ from public.occurrences where id = target_occurrence;
  if found then
    select * into o from public.occasions where id = occ.occasion_id and deleted_at is null;
  end if;
  if o.id is null or ((select auth.uid()) is not null and not private.can_see_occasion(o.id)) then
    raise exception 'Occasion not found' using errcode = 'P0002';
  end if;
  perform private.check_celebration_day(occ.date, celebrate_on);

  update public.occurrences set celebrate_on = set_celebration_day.celebrate_on
  where id = occ.id;
  perform private.reschedule(occ.id, coalesce(as_of, private.local_today(o.owner_id)));
  perform private.generate(o.household_id, as_of);
end;
$$;

revoke execute on function private.set_celebration_day(uuid, date, date) from public, anon, authenticated;

-- "Celebrate on": both partners can change it on an occasion they can see.
-- Leave celebrate_on out to go back to the official date.
create function public.set_celebration_day(target_occurrence uuid, celebrate_on date default null)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.set_celebration_day(target_occurrence, celebrate_on, null)
$$;

revoke execute on function public.set_celebration_day(uuid, date) from public, anon;
grant execute on function public.set_celebration_day(uuid, date) to authenticated;

-- Same, with a fixed "today". For tests (secret key only).
create function public.set_celebration_day_as_of(target_occurrence uuid, as_of date, celebrate_on date default null)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.set_celebration_day(target_occurrence, celebrate_on, as_of)
$$;

revoke execute on function public.set_celebration_day_as_of(uuid, date, date) from public, anon, authenticated;
grant execute on function public.set_celebration_day_as_of(uuid, date, date) to service_role;


-- ===========================================================================
-- Keeping occasions tidy when dates or contacts go away
-- ===========================================================================

-- Deleting an important date retires the occasions planned on it.
create function private.important_dates_retire_occasions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o record;
begin
  for o in select id from public.occasions where important_date_id = old.id loop
    perform private.retire_occasion(o.id);
  end loop;
  return old;
end;
$$;

create trigger important_dates_retire_occasions
before delete on public.important_dates
for each row execute function private.important_dates_retire_occasions();

-- delete_contact, updated: when a contact is handed over to the other partner,
-- the deleter's occasions on its dates are retired too (they can no longer
-- see the person).
create or replace function public.delete_contact(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  c public.contacts%rowtype;
  heir uuid;
  o record;
begin
  select * into c
  from public.contacts
  where id = target_id
    and household_id = private.my_household_id()
    and (owner_id = me or visibility = 'shared')
  for update;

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

  select x.owner_id into heir
  from (
    select n.owner_id from public.notes n where n.contact_id = c.id and n.owner_id <> me
    union
    select g.owner_id from public.gift_ideas g where g.contact_id = c.id and g.owner_id <> me
  ) x
  limit 1;

  if heir is null then
    delete from public.contacts where id = c.id;
  else
    for o in
      select oc.id from public.occasions oc
      join public.important_dates d on d.id = oc.important_date_id
      where d.contact_id = c.id and oc.owner_id = me
    loop
      perform private.retire_occasion(o.id);
    end loop;
    delete from public.notes where contact_id = c.id and owner_id = me;
    delete from public.gift_ideas where contact_id = c.id and owner_id = me;
    update public.contacts
    set owner_id = heir, visibility = 'private'
    where id = c.id;
  end if;
end;
$$;

-- Changing an occasion's visibility or "assigned to" carries over to the
-- tasks it already created. (Only the owner can change visibility, and the
-- tasks have the same owner.) Tasks someone reassigned by hand keep theirs.
create function private.occasions_sync_tasks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.visibility is distinct from old.visibility then
    update public.tasks
    set visibility = new.visibility,
        assignee_id = case when new.visibility = 'private' then new.owner_id else assignee_id end
    where occasion_id = new.id;
  end if;
  if new.default_assignee_id is distinct from old.default_assignee_id then
    update public.tasks
    set assignee_id = new.default_assignee_id
    where occasion_id = new.id and status = 'todo'
      and assignee_id is not distinct from old.default_assignee_id;
  end if;
  return null;
end;
$$;

create trigger occasions_sync_tasks
after update of visibility, default_assignee_id on public.occasions
for each row execute function private.occasions_sync_tasks();

-- ===========================================================================
-- Starter templates and holidays for each household
-- ===========================================================================
create function private.seed_household(target_household uuid, first_member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  big uuid;
  bday uuid;
begin
  if exists (select 1 from public.templates where household_id = target_household) then
    return;
  end if;

  insert into public.templates (household_id, name) values (target_household, 'Big holiday')
  returning id into big;
  insert into public.templates (household_id, name) values (target_household, 'Birthday')
  returning id into bday;

  insert into public.template_steps (template_id, title, offset_days, position) values
    (big, 'Decide the plan', 49, 1),
    (big, 'Gift ideas', 30, 2),
    (big, 'Buy gift', 14, 3),
    (big, 'Buy card', 14, 4),
    (big, 'Mail card', 7, 5),
    (big, 'Confirm plans, wrap gift', 1, 6),
    (big, 'Call, text or celebrate', 0, 7),
    (bday, 'Decide the plan', 28, 1),
    (bday, 'Gift ideas', 30, 2),
    (bday, 'Buy gift', 14, 3),
    (bday, 'Buy card', 14, 4),
    (bday, 'Mail card', 7, 5),
    (bday, 'Confirm plans, wrap gift', 1, 6),
    (bday, 'Call, text or celebrate', 0, 7);

  -- Our usual holidays (US dates, Western Easter). Shared, for both of us.
  insert into public.occasions (
    household_id, owner_id, visibility, kind, title, template_id,
    holiday_rule, rule_month, rule_day, rule_weekday, rule_nth, in_usual_list
  ) values
    (target_household, first_member, 'shared', 'holiday', 'Valentine''s Day', big, 'fixed', 2, 14, null, null, true),
    (target_household, first_member, 'shared', 'holiday', 'Easter', big, 'easter', null, null, null, null, true),
    (target_household, first_member, 'shared', 'holiday', 'Mother''s Day', big, 'nth_weekday', 5, null, 0, 2, true),
    (target_household, first_member, 'shared', 'holiday', 'Father''s Day', big, 'nth_weekday', 6, null, 0, 3, true),
    (target_household, first_member, 'shared', 'holiday', 'Halloween', big, 'fixed', 10, 31, null, null, true),
    (target_household, first_member, 'shared', 'holiday', 'Thanksgiving', big, 'nth_weekday', 11, null, 4, 4, true),
    (target_household, first_member, 'shared', 'holiday', 'Christmas Eve', big, 'fixed', 12, 24, null, null, true),
    (target_household, first_member, 'shared', 'holiday', 'Christmas', big, 'fixed', 12, 25, null, null, true),
    (target_household, first_member, 'shared', 'holiday', 'New Year''s Eve', big, 'fixed', 12, 31, null, null, true);
end;
$$;

revoke execute on function private.seed_household(uuid, uuid) from public, anon, authenticated;

-- The first member of a new household gets the starter set.
create function private.household_members_seed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.seed_household(new.household_id, new.user_id);
  return new;
end;
$$;

create trigger household_members_seed
after insert on public.household_members
for each row execute function private.household_members_seed();

-- Existing households (the hosted one) get theirs now.
select private.seed_household(m.household_id, m.user_id)
from (
  select distinct on (household_id) household_id, user_id
  from public.household_members
  order by household_id, created_at, user_id
) m;

-- ===========================================================================
-- Table privileges
-- ===========================================================================
grant select, insert, update, delete on
  public.templates, public.template_steps, public.occasions, public.occasion_steps,
  public.occurrences, public.holiday_years, public.tasks
  to service_role;

grant select on
  public.templates, public.template_steps, public.occasions, public.occasion_steps,
  public.occurrences, public.holiday_years, public.tasks
  to authenticated;

grant insert (name), update (name), delete on public.templates to authenticated;
grant insert (template_id, title, offset_days, position),
      update (title, offset_days, position),
      delete on public.template_steps to authenticated;

grant insert (kind, title, template_id, important_date_id, event_date, holiday_rule,
              rule_month, rule_day, rule_weekday, rule_nth, in_usual_list,
              default_assignee_id, visibility),
      update (title, template_id, event_date, in_usual_list, default_assignee_id, visibility)
  on public.occasions to authenticated;
-- No DELETE on occasions: use delete_occasion().

grant insert (occasion_id, template_step_id, enabled, title, offset_days),
      update (enabled, title, offset_days),
      delete on public.occasion_steps to authenticated;

-- occurrences and holiday_years: read-only; written by the functions above.

grant insert (title, notes, due_date, assignee_id, visibility, contact_id),
      update (title, notes, due_date, status, snoozed_until, assignee_id, visibility, contact_id),
      delete on public.tasks to authenticated;

-- ===========================================================================
-- Policies
-- ===========================================================================

-- templates and their steps: shared by the household.
create policy "Household sees its templates"
on public.templates for select to authenticated
using (household_id = (select private.my_household_id()));

create policy "Household adds templates"
on public.templates for insert to authenticated
with check (household_id = (select private.my_household_id()));

create policy "Household edits its templates"
on public.templates for update to authenticated
using (household_id = (select private.my_household_id()))
with check (household_id = (select private.my_household_id()));

create policy "Household deletes its templates"
on public.templates for delete to authenticated
using (household_id = (select private.my_household_id()));

create policy "Household sees its template steps"
on public.template_steps for select to authenticated
using (exists (select 1 from public.templates t where t.id = template_id));

create policy "Household adds template steps"
on public.template_steps for insert to authenticated
with check (exists (select 1 from public.templates t where t.id = template_id));

create policy "Household edits template steps"
on public.template_steps for update to authenticated
using (exists (select 1 from public.templates t where t.id = template_id))
with check (exists (select 1 from public.templates t where t.id = template_id));

create policy "Household deletes template steps"
on public.template_steps for delete to authenticated
using (exists (select 1 from public.templates t where t.id = template_id));

-- occasions: visible if yours or shared, and on a person you can see.
-- Both partners can edit a shared occasion; only the owner changes
-- visibility (trigger) or deletes (delete_occasion).
-- Written against the row's own columns (not can_see_occasion), so a row
-- that is being inserted can be returned by the same statement.
create policy "See visible occasions"
on public.occasions for select to authenticated
using (
  household_id = (select private.my_household_id())
  and (owner_id = (select auth.uid()) or visibility = 'shared')
  and (
    important_date_id is null
    or exists (
      select 1 from public.important_dates d
      where d.id = important_date_id and private.can_see_contact(d.contact_id)
    )
  )
);

create policy "Add occasions to own household"
on public.occasions for insert to authenticated
with check (
  household_id = (select private.my_household_id())
  and owner_id = (select auth.uid())
  and (template_id is null or exists (select 1 from public.templates t where t.id = template_id))
);

create policy "Edit visible occasions"
on public.occasions for update to authenticated
using (
  household_id = (select private.my_household_id())
  and (owner_id = (select auth.uid()) or visibility = 'shared')
  and (
    important_date_id is null
    or exists (
      select 1 from public.important_dates d
      where d.id = important_date_id and private.can_see_contact(d.contact_id)
    )
  )
)
with check (
  household_id = (select private.my_household_id())
  and (owner_id = (select auth.uid()) or visibility = 'shared')
  and (template_id is null or exists (select 1 from public.templates t where t.id = template_id))
);

-- occasion_steps: follow the occasion; the step must belong to its template.
create policy "See steps of visible occasions"
on public.occasion_steps for select to authenticated
using ((select private.can_see_occasion(occasion_id)));

create policy "Change steps of visible occasions"
on public.occasion_steps for insert to authenticated
with check (
  (select private.can_see_occasion(occasion_id))
  and exists (
    select 1 from public.occasions o
    join public.template_steps ts on ts.template_id = o.template_id
    where o.id = occasion_id and ts.id = template_step_id
  )
);

create policy "Edit steps of visible occasions"
on public.occasion_steps for update to authenticated
using ((select private.can_see_occasion(occasion_id)))
with check ((select private.can_see_occasion(occasion_id)));

create policy "Remove step changes of visible occasions"
on public.occasion_steps for delete to authenticated
using ((select private.can_see_occasion(occasion_id)));

-- occurrences: follow the occasion.
create policy "See occurrences of visible occasions"
on public.occurrences for select to authenticated
using ((select private.can_see_occasion(occasion_id)));

-- holiday_years: the household's.
create policy "Household sees its holiday years"
on public.holiday_years for select to authenticated
using (household_id = (select private.my_household_id()));

-- tasks: yours, or shared on an occasion and person you can see.
create policy "See own tasks and shared ones"
on public.tasks for select to authenticated
using (
  household_id = (select private.my_household_id())
  and (
    owner_id = (select auth.uid())
    or (
      visibility = 'shared'
      and (occasion_id is null or (select private.can_see_occasion(occasion_id)))
      and (contact_id is null or (select private.can_see_contact(contact_id)))
    )
  )
);

create policy "Add tasks by hand"
on public.tasks for insert to authenticated
with check (
  household_id = (select private.my_household_id())
  and owner_id = (select auth.uid())
  and occurrence_id is null
  and template_step_id is null
);

create policy "Edit own and shared tasks"
on public.tasks for update to authenticated
using (
  household_id = (select private.my_household_id())
  and (
    owner_id = (select auth.uid())
    or (
      visibility = 'shared'
      and (occasion_id is null or (select private.can_see_occasion(occasion_id)))
      and (contact_id is null or (select private.can_see_contact(contact_id)))
    )
  )
)
with check (
  household_id = (select private.my_household_id())
  and (owner_id = (select auth.uid()) or visibility = 'shared')
);

-- Only tasks added by hand can be deleted (generated ones are skipped
-- instead, or they would come back).
create policy "Delete own hand-added tasks"
on public.tasks for delete to authenticated
using (owner_id = (select auth.uid()) and occurrence_id is null);
