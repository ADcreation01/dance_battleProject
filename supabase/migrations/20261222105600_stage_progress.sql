-- LIVE-5: how far the judges are with a solo stage, so the MC does not close scoring too early.
-- Counts only, like battle_progress: nobody learns a score or who gave it.
-- A sheet is one judge's scores for one approved entry. Only judges who are active now count.
create function public.stage_progress(p_stage uuid) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  cat uuid;
  ev uuid;
  judges integer;
  entries integer;
  result jsonb;
begin
  select category_id into cat from public.stages where id = p_stage;
  if cat is null then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  ev := private.event_of_category(cat);
  if not (private.is_event_judge(ev) or private.has_event_role(ev, array['host'])) then
    raise exception 'Only the judges and the organizer team can see this.' using errcode = '42501';
  end if;

  judges := private.judge_count(ev);
  select count(*) into entries from public.entries e where e.category_id = cat and e.status = 'approved';

  with sheets as (
    select distinct s.judge_id, s.entry_id
    from public.scores s
    join public.entries e on e.id = s.entry_id and e.status = 'approved'
    join public.event_staff st on st.event_id = ev and st.user_id = s.judge_id
      and st.status = 'active' and st.role in ('judge', 'head_judge')
    where s.stage_id = p_stage
  )
  select jsonb_build_object(
    'judges', judges,
    'judges_done', (
      select count(*) from (
        select judge_id from sheets group by judge_id having count(*) >= entries
      ) done
    ),
    'sheets_in', (select count(*) from sheets),
    'sheets_expected', judges * entries
  ) into result;
  return result;
end;
$$;

revoke execute on function public.stage_progress(uuid) from public, anon;
grant execute on function public.stage_progress(uuid) to authenticated;
