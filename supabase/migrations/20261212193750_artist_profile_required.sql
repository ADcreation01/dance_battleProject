-- REG-1: an artist profile must be turned on and filled before registering in a category.
--
-- "Ready" means the person turned the artist profile on (they have the artist role) and filled in
-- the name, handle, city, at least one style and the bio. The super admin's verification (the gold
-- ring) is not needed. Audience tickets are not checked. The same rule is mirrored in
-- lib/artist/profile-ready.ts for the register screen, and both are tested on the same cases.

create function private.artist_profile_ready(p_user uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles r where r.user_id = p_user and r.role = 'artist')
    and exists (
      select 1 from public.profiles p
      where p.id = p_user
        and btrim(p.name) <> ''
        and btrim(coalesce(p.handle, '')) <> ''
        and btrim(coalesce(p.city, '')) <> ''
        and btrim(coalesce(p.bio, '')) <> ''
        and coalesce(array_length(p.styles, 1), 0) > 0
    );
$$;

-- Only register_entry (a security definer function) calls it, so nobody can probe another person.
revoke all on function private.artist_profile_ready(uuid) from public, anon, authenticated;

create or replace function public.register_entry(p_category uuid, p_crew uuid default null, p_roster uuid[] default '{}')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  cat public.categories;
  ev public.events;
  taken integer;
  roster uuid[];
  mate uuid;
  new_id uuid;
begin
  if uid is null then
    raise exception 'Log in to register.' using errcode = '42501';
  end if;

  -- Lock the category so two people cannot take the last seat together.
  select * into cat from public.categories where id = p_category for update;
  if not found then
    raise exception 'We could not find this category.' using errcode = 'P0002';
  end if;
  -- REG-1: anyone who dances in a category needs a filled artist profile first. Audience tickets
  -- are for people who only watch, so they are not checked.
  if cat.format <> 'audience' and not private.artist_profile_ready(uid) then
    raise exception 'Complete your artist profile before you register.' using errcode = 'P0001';
  end if;
  select * into ev from public.events where id = cat.event_id;
  if ev.status not in ('published', 'live') or ev.hidden then
    raise exception 'Registration is not open for this event.';
  end if;
  if now() >= cat.closes_at then
    raise exception 'Registration for this category has closed.';
  end if;
  select count(*) into taken from public.entries
  where category_id = cat.id and status not in ('cancelled', 'rejected', 'no_show');
  if taken >= cat.capacity then
    raise exception 'This category is full.';
  end if;

  if cat.entry_size = 1 then
    if p_crew is not null then
      raise exception 'This category is for one dancer.';
    end if;
    roster := array[uid];
    insert into public.entries (category_id, user_id, roster) values (cat.id, uid, roster) returning id into new_id;
  else
    if p_crew is null or not private.is_crew_captain(p_crew) then
      raise exception 'Only a crew captain can register a crew.' using errcode = '42501';
    end if;
    roster := array(select distinct x from unnest(p_roster) as x);
    if coalesce(array_length(roster, 1), 0) <> cat.entry_size then
      raise exception 'Pick exactly % dancers for this category.', cat.entry_size;
    end if;
    foreach mate in array roster loop
      if mate <> uid and not exists (
        select 1 from public.crew_members where crew_id = p_crew and user_id = mate and status = 'active'
      ) then
        raise exception 'Everyone on the roster must be an active member of the crew.';
      end if;
    end loop;
    insert into public.entries (category_id, crew_id, roster) values (cat.id, p_crew, roster) returning id into new_id;
  end if;

  return new_id;
exception when unique_violation then
  raise exception 'You are already registered in this category.';
end;
$$;
