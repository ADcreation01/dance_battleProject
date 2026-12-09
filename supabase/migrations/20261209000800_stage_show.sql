-- What the judge phones and the control screen need for solo stages and auditions (JDG-4, AUD-1, AUD-2).
--
--  * `stage_queue` lists a stage's approved entries in running order with their queue status. Entries
--    are private, so judges and the host read this through a function that checks the role.
--  * `set_stage_status` opens a stage for scoring or closes it. Scores and audition decisions are
--    only taken while the stage is live (the functions answer `late` otherwise).

create function public.stage_queue(p_stage uuid)
returns table (entry_id uuid, name text, entry_no integer, queue_position integer, queue_status text)
language plpgsql stable security definer set search_path = public
as $$
declare
  cat uuid;
  ev uuid;
begin
  select category_id into cat from public.stages where id = p_stage;
  if cat is null then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  ev := private.event_of_category(cat);
  if not (private.is_event_judge(ev) or private.has_event_role(ev, array['host'])) then
    raise exception 'Only the judges and the organizer team can see the running order.' using errcode = '42501';
  end if;
  return query
  select e.id, coalesce(pr.name, crw.name), e.entry_no, e.queue_position, e.queue_status
  from public.entries e
  left join public.profiles pr on pr.id = e.user_id
  left join public.crews crw on crw.id = e.crew_id
  where e.category_id = cat and e.status = 'approved'
  order by e.queue_position nulls last, e.entry_no;
end;
$$;

-- Opens a solo or audition stage for judges ('live') or closes it ('done'). Brackets open by
-- themselves when their first battle starts, so they are not handled here.
create function public.set_stage_status(p_stage uuid, p_status text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  st record;
begin
  select id, category_id, kind, status into st from public.stages where id = p_stage for update;
  if not found then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(private.event_of_category(st.category_id), array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  if st.kind = 'bracket' then
    raise exception 'A bracket opens when its first battle starts.';
  end if;
  if p_status = 'live' then
    if st.status = 'done' then
      raise exception 'This stage is closed.';
    end if;
    update public.stages set status = 'live' where id = p_stage;
  elsif p_status = 'done' then
    update public.stages set status = 'done' where id = p_stage;
  else
    raise exception 'Use live or done.';
  end if;
end;
$$;

revoke execute on function public.stage_queue(uuid), public.set_stage_status(uuid, text) from public, anon;
grant execute on function public.stage_queue(uuid), public.set_stage_status(uuid, text) to authenticated;
