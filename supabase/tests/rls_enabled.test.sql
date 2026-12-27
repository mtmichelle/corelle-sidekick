-- Guards the rule "RLS on for every table". Runs with `npm test`.
-- Any new table without RLS, or a view that ignores RLS, fails this test.
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

select is_empty(
  $$
    select c.relname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity
  $$,
  'every table in public has RLS turned on'
);

-- Views run with their owner's rights by default, which skips RLS.
-- Any view in public must be created with security_invoker = true.
select is_empty(
  $$
    select c.relname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('v', 'm')
      and not coalesce(
        (select option_value::boolean
         from pg_catalog.pg_options_to_table(c.reloptions)
         where option_name = 'security_invoker'),
        false
      )
  $$,
  'every view in public respects RLS (security_invoker)'
);

select * from finish();
rollback;
