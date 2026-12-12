-- ADM-1: one super admin, and that account holds no other role.
--
--  * At most one account can be super_admin.
--  * The super admin cannot also be an artist or an organizer, and an artist or organizer
--    cannot be made super admin. (Plain audience members hold no row in user_roles.)
-- Set the admin once in the SQL editor (see docs/deploy.md).

create unique index user_roles_one_super_admin on public.user_roles (role)
  where role = 'super_admin';

create function public.user_roles_admin_only() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.role = 'super_admin' then
    if exists (
      select 1 from public.user_roles where user_id = new.user_id and role <> 'super_admin'
    ) then
      raise exception 'The super admin account cannot hold another role.' using errcode = '23514';
    end if;
  elsif exists (
    select 1 from public.user_roles where user_id = new.user_id and role = 'super_admin'
  ) then
    raise exception 'The super admin account cannot hold another role.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger user_roles_admin_only before insert or update of role, user_id on public.user_roles
  for each row execute function public.user_roles_admin_only();

-- A trigger function: nobody calls it through the API.
revoke execute on function public.user_roles_admin_only() from public, anon, authenticated;
