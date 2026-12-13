-- PRO-3: one artist, one account. An artist gives a phone number when the artist profile is turned
-- on, and one phone number can belong to one artist only. A second login with the same number is
-- refused with a message that points back to the first account. The number is not checked by SMS
-- (SMS costs money); it stops the same person making a second artist account by accident or habit.
--
-- The number is private: it lives in its own table that only its owner and the super admin can
-- read, never in `profiles`, which is public. It is written only by become_artist and
-- set_artist_phone, which check the person is logged in.

-- A 10-digit Indian mobile number from what people type: "+91 98450 12345", "098450-12345".
create function private.clean_phone(p_phone text) returns text
language sql immutable
as $$
  select case
    when digits ~ '^91[6-9][0-9]{9}$' then substr(digits, 3)
    when digits ~ '^0[6-9][0-9]{9}$' then substr(digits, 2)
    when digits ~ '^[6-9][0-9]{9}$' then digits
    else null
  end
  from (select regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') as digits) d;
$$;

create table public.artist_contacts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index artist_contacts_phone_key on public.artist_contacts (phone);
create trigger set_updated_at before update on public.artist_contacts
  for each row execute function public.set_updated_at();

alter table public.artist_contacts enable row level security;
create policy artist_contacts_read on public.artist_contacts for select to authenticated
  using (user_id = (select auth.uid()) or private.is_super_admin());
grant select on public.artist_contacts to authenticated;

-- Saves the number for a person. A number used by another artist is refused.
create function private.save_artist_phone(p_user uuid, p_phone text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  clean text := private.clean_phone(p_phone);
begin
  if clean is null then
    raise exception 'Enter a 10-digit Indian mobile number, like 98450 12345.' using errcode = 'P0001';
  end if;
  insert into public.artist_contacts (user_id, phone) values (p_user, clean)
  on conflict (user_id) do update set phone = excluded.phone;
exception when unique_violation then
  raise exception 'This phone number already belongs to another artist profile. Log in with that account instead.'
    using errcode = 'P0001';
end;
$$;
revoke all on function private.save_artist_phone(uuid, text) from public, anon, authenticated;
revoke all on function private.clean_phone(text) from public, anon, authenticated;

-- Turning on an artist profile now needs the phone number.
drop function public.become_artist();
create function public.become_artist(p_phone text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Log in to continue.' using errcode = '42501';
  end if;
  perform private.save_artist_phone(uid, p_phone);
  insert into public.user_roles (user_id, role) values (uid, 'artist') on conflict (user_id, role) do nothing;
end;
$$;

-- For artists who turned the profile on before the phone number was asked, and to change it later.
create function public.set_artist_phone(p_phone text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Log in to continue.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.user_roles where user_id = uid and role = 'artist') then
    raise exception 'Turn on your artist profile first.' using errcode = 'P0001';
  end if;
  perform private.save_artist_phone(uid, p_phone);
end;
$$;

revoke execute on function public.become_artist(text), public.set_artist_phone(text) from public, anon, authenticated;
grant execute on function public.become_artist(text), public.set_artist_phone(text) to authenticated;
