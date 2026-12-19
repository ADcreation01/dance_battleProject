-- Guards the whole API surface so a future migration cannot quietly open something up.
begin;
select plan(4);

select is(
  (select coalesce(string_agg(p.proname, ', ' order by p.proname), '')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  'category_results, category_seats_taken, submit_lead',
  'anonymous visitors can call exactly three functions: the Talk to us form, published results (STG-4) and the public seat counts (REG-1)');

select is(
  (select coalesce(string_agg(p.proname, ', ' order by p.proname), '')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and has_function_privilege('authenticated', p.oid, 'execute')
     and p.proname in ('set_updated_at', 'handle_new_user', 'guard_event_update', 'write_audit_log', 'user_roles_admin_only')),
  '',
  'trigger functions cannot be called by anyone through the API');

select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  '',
  'every table in public has row level security on');

select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'insert') or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))),
  '',
  'anonymous visitors cannot write to any table directly');

select * from finish();
rollback;
