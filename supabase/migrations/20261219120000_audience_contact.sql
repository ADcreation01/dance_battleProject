-- REG-2: an audience buyer's name, phone and city are saved when they get the ticket.
--
-- Until now the audience form asked for them and threw them away, so the payments queue and the gate
-- showed the first part of the buyer's email instead of their name. Now:
--   * name and city go to the buyer's profile (what the queue, the gate and the ticket show), but only
--     for a person who is not an artist: an artist's profile name is their own page and stays theirs;
--   * the phone goes to its own private table. Unlike an artist's number (PRO-3) it may repeat, since
--     one person can buy for friends or share a family phone. Only the buyer and the super admin read it.
-- Everything is written through save_my_contact, which checks the person is logged in.

create table public.audience_contacts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.audience_contacts
  for each row execute function public.set_updated_at();

alter table public.audience_contacts enable row level security;
create policy audience_contacts_read on public.audience_contacts for select to authenticated
  using (user_id = (select auth.uid()) or private.is_super_admin());
grant select on public.audience_contacts to authenticated;

create function public.save_my_contact(p_name text, p_phone text, p_city text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  clean text := private.clean_phone(p_phone);
  nm text := btrim(coalesce(p_name, ''));
  ct text := btrim(coalesce(p_city, ''));
begin
  if uid is null then
    raise exception 'Log in to continue.' using errcode = '42501';
  end if;
  if char_length(nm) not between 2 and 40 then
    raise exception 'Enter your full name.' using errcode = 'P0001';
  end if;
  if char_length(ct) not between 2 and 40 then
    raise exception 'Enter your city.' using errcode = 'P0001';
  end if;
  if clean is null then
    raise exception 'Enter a 10-digit Indian mobile number, like 98450 12345.' using errcode = 'P0001';
  end if;

  insert into public.audience_contacts (user_id, phone) values (uid, clean)
  on conflict (user_id) do update set phone = excluded.phone;

  -- An artist's profile name and city belong to their public page; leave them alone.
  if not exists (select 1 from public.user_roles where user_id = uid and role = 'artist') then
    update public.profiles set name = nm, city = ct where id = uid;
  end if;
end;
$$;

revoke execute on function public.save_my_contact(text, text, text) from public, anon, authenticated;
grant execute on function public.save_my_contact(text, text, text) to authenticated;
