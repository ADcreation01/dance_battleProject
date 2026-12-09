-- Profiles and crews (PRO-1, PRO-2, REG-2): what visitors may see of people, and the crew rules a
-- policy cannot express.
--
--  * The captain is always an active member, so they can be on a roster, and cannot leave while captain.
--  * Handing over the captaincy is a function: the crews table lets nobody write captain_id directly.
--  * `public_artists` shows who holds a verified artist badge. user_roles itself stays private.
--  * `public_event_judges` shows the judges of a visible event, for event and profile pages.

-- ---------------------------------------------------------------------------------------------
-- Crew membership rules
-- ---------------------------------------------------------------------------------------------

create function public.crew_keep_captain_member() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.crew_members (crew_id, user_id, status)
  values (new.id, new.captain_id, 'active')
  on conflict (crew_id, user_id) do update set status = 'active';
  return new;
end;
$$;

create trigger crews_keep_captain_member after insert or update of captain_id on public.crews
  for each row execute function public.crew_keep_captain_member();

create function public.crew_captain_stays() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Deleting the whole crew removes its members too, and that is fine.
  if pg_trigger_depth() = 1
    and exists (select 1 from public.crews where id = old.crew_id and captain_id = old.user_id) then
    raise exception 'The captain cannot leave. Hand the crew to someone else first.' using errcode = '42501';
  end if;
  return old;
end;
$$;

create trigger crew_members_captain_stays before delete on public.crew_members
  for each row execute function public.crew_captain_stays();

revoke execute on function public.crew_keep_captain_member(), public.crew_captain_stays()
  from public, anon, authenticated;

-- PRO-2: the captain hands the crew to an active member. The old captain stays on as a member.
create function public.transfer_captaincy(p_crew uuid, p_to uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not private.is_crew_captain(p_crew) then
    raise exception 'Only the captain can hand over the crew.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.crew_members where crew_id = p_crew and user_id = p_to and status = 'active'
  ) then
    raise exception 'Pick a member who has joined the crew.';
  end if;
  update public.crews set captain_id = p_to where id = p_crew;
end;
$$;

revoke execute on function public.transfer_captaincy(uuid, uuid) from public, anon;
grant execute on function public.transfer_captaincy(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Public views
-- ---------------------------------------------------------------------------------------------

-- Artists, and whether the super admin has verified them (the gold ring).
create view public.public_artists with (security_barrier = true) as
  select ur.user_id, ur.verified
  from public.user_roles ur
  join public.profiles p on p.id = ur.user_id and not p.hidden
  where ur.role = 'artist';

-- Judges of events that visitors can see, by profile.
create view public.public_event_judges with (security_barrier = true) as
  select s.event_id, s.user_id, p.handle, p.name
  from public.event_staff s
  join public.events e on e.id = s.event_id and e.status <> 'draft' and not e.hidden
  join public.profiles p on p.id = s.user_id and not p.hidden
  where s.role in ('judge', 'head_judge') and s.status = 'active' and s.user_id is not null;

grant select on public.public_artists, public.public_event_judges to anon, authenticated;
