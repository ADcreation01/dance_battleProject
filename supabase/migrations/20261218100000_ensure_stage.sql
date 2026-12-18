-- The organizer sets up the stage of a category from the app (BAT-2, STG-1, AUD-1).
--
-- Until now nothing in the app created a row in `stages`, so a bracket could not be seeded and a solo
-- stage or audition never showed on the run-of-show screen. Direct inserts on `stages` are closed to
-- signed-in users (as for the other show tables), so the app asks this function instead.
--
-- The kind of stage follows the category's format, the caller does not choose it:
--   1v1, 2v2, 3v3, crew, timed_battle  ->  bracket  (seeded with `seed_bracket`)
--   solo_stage, group_choreo           ->  final    (judges score each entry)
--   audition                           ->  prelim   (judges decide one entry at a time)
-- Safe to repeat: when the stage already exists its id comes back and nothing changes.

create function public.ensure_stage(p_category uuid) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  cat record;
  ev uuid;
  wanted text;
  found_id uuid;
begin
  select id, format into cat from public.categories where id = p_category;
  if not found then
    raise exception 'We could not find this category.' using errcode = 'P0002';
  end if;
  ev := private.event_of_category(p_category);
  if not private.is_event_team(ev) then
    raise exception 'Only the organizer team can set up the show.' using errcode = '42501';
  end if;
  if (select status from public.events where id = ev) not in ('published', 'live') then
    raise exception 'The show can be set up once the event is published and until it ends.';
  end if;

  wanted := case cat.format
    when '1v1' then 'bracket'
    when '2v2' then 'bracket'
    when '3v3' then 'bracket'
    when 'crew' then 'bracket'
    when 'timed_battle' then 'bracket'
    when 'solo_stage' then 'final'
    when 'group_choreo' then 'final'
    when 'audition' then 'prelim'
  end;
  if wanted is null then
    raise exception 'This kind of category has no stage to set up.';
  end if;

  select id into found_id from public.stages
  where category_id = p_category and kind = wanted
  order by created_at
  limit 1;
  if found_id is not null then
    return found_id;
  end if;

  insert into public.stages (category_id, kind) values (p_category, wanted) returning id into found_id;
  return found_id;
end;
$$;

revoke execute on function public.ensure_stage(uuid) from public, anon;
grant execute on function public.ensure_stage(uuid) to authenticated;
