-- Results: who may see the ranking, and what the public sees once it is published (STG-2, STG-3, STG-4).
--
-- The ranking maths moves into `private.stage_ranking`, with no role check, so one copy serves the
-- organizer ranking (`compute_stage_ranking`, team only) and the public one (`category_results`, which
-- only answers once the organizer has published, and only as much as they chose to show).
-- A category's `results_mode` is the publish switch: none, placements, totals or full.

create function private.stage_ranking(p_stage uuid)
returns table (entry_id uuid, name text, place integer, average numeric, penalty numeric, total numeric, tied boolean)
language plpgsql stable security definer set search_path = public
as $$
declare
  cat uuid;
  ev uuid;
  drop_hl boolean;
  tie_criterion text;
  head uuid;
  n integer;
begin
  select category_id into cat from public.stages where id = p_stage;
  if cat is null then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  ev := private.event_of_category(cat);

  drop_hl := private.judging_bool(cat, 'drop_high_low', false);
  tie_criterion := private.judging_text(cat, 'tie_break');
  select s.user_id into head from public.event_staff s
  where s.event_id = ev and s.role = 'head_judge' and s.status = 'active'
  order by s.user_id limit 1;
  select count(*)::integer into n from private.criteria_of(cat);

  return query
  with sheet as (
    select sc.entry_id as eid, sc.judge_id as jid, sum(sc.value * cr.weight) as sheet_total, count(*) as scored
    from public.scores sc
    join private.criteria_of(cat) cr on cr.name = sc.criterion
    where sc.stage_id = p_stage
    group by sc.entry_id, sc.judge_id
  ),
  complete as (
    select * from sheet where scored = n
  ),
  ordered as (
    select cm.*,
      count(*) over (partition by cm.eid) as sheets,
      row_number() over (partition by cm.eid order by cm.sheet_total asc, cm.jid asc) as rn_low,
      row_number() over (partition by cm.eid order by cm.sheet_total desc, cm.jid desc) as rn_high
    from complete cm
  ),
  counted as (
    select o.eid, avg(o.sheet_total) as avg_total
    from ordered o
    where not (drop_hl and o.sheets >= 3 and (o.rn_low = 1 or o.rn_high = 1))
    group by o.eid
  ),
  pen as (
    select p.entry_id as eid, sum(p.points) as pts from public.stage_penalties p
    where p.stage_id = p_stage group by p.entry_id
  ),
  tie_avg as (
    select sc.entry_id as eid, avg(sc.value) as v from public.scores sc
    where sc.stage_id = p_stage and sc.criterion = tie_criterion group by sc.entry_id
  ),
  head_total as (
    select cm.eid, cm.sheet_total as v from complete cm where cm.jid = head
  ),
  base as (
    select
      e.id as eid,
      coalesce(pr.name, crw.name) as ename,
      (ct.eid is not null) as has_scores,
      coalesce(ct.avg_total, 0) as avg_total,
      coalesce(pen.pts, 0) as pen_points,
      round(greatest(0, coalesce(ct.avg_total, 0) - coalesce(pen.pts, 0)), 2) as final_total,
      coalesce(tie_avg.v, 0) as tie_value,
      coalesce(head_total.v, 0) as head_value
    from public.entries e
    left join public.profiles pr on pr.id = e.user_id
    left join public.crews crw on crw.id = e.crew_id
    left join counted ct on ct.eid = e.id
    left join pen on pen.eid = e.id
    left join tie_avg on tie_avg.eid = e.id
    left join head_total on head_total.eid = e.id
    where e.category_id = cat and e.status = 'approved'
  )
  select
    b.eid,
    b.ename,
    (rank() over (order by b.has_scores desc, b.final_total desc, b.tie_value desc, b.head_value desc))::integer,
    round(b.avg_total, 2),
    b.pen_points,
    b.final_total,
    count(*) over (partition by b.has_scores, b.final_total, b.tie_value, b.head_value) > 1
  from base b
  order by 3, 2;
end;
$$;

-- Each judge's weighted total for each entry, and whether it was dropped as highest or lowest.
create function private.stage_sheets(p_stage uuid)
returns table (entry_id uuid, judge_id uuid, judge text, total numeric, dropped boolean)
language plpgsql stable security definer set search_path = public
as $$
declare
  cat uuid;
  drop_hl boolean;
  n integer;
begin
  select category_id into cat from public.stages where id = p_stage;
  drop_hl := private.judging_bool(cat, 'drop_high_low', false);
  select count(*)::integer into n from private.criteria_of(cat);
  return query
  with sheet as (
    select sc.entry_id as eid, sc.judge_id as jid, sum(sc.value * cr.weight) as sheet_total, count(*) as scored
    from public.scores sc
    join private.criteria_of(cat) cr on cr.name = sc.criterion
    where sc.stage_id = p_stage
    group by sc.entry_id, sc.judge_id
  ),
  complete as (select * from sheet where scored = n),
  ordered as (
    select cm.*,
      count(*) over (partition by cm.eid) as sheets,
      row_number() over (partition by cm.eid order by cm.sheet_total asc, cm.jid asc) as rn_low,
      row_number() over (partition by cm.eid order by cm.sheet_total desc, cm.jid desc) as rn_high
    from complete cm
  )
  select o.eid, o.jid, coalesce(pr.name, 'Judge'), round(o.sheet_total, 2),
    (drop_hl and o.sheets >= 3 and (o.rn_low = 1 or o.rn_high = 1))
  from ordered o left join public.profiles pr on pr.id = o.jid
  order by o.eid, 3;
end;
$$;

-- The same ranking, now a thin wrapper that checks the caller.
create or replace function public.compute_stage_ranking(p_stage uuid)
returns table (entry_id uuid, name text, place integer, average numeric, penalty numeric, total numeric, tied boolean)
language plpgsql stable security definer set search_path = public
as $$
declare
  ev uuid;
begin
  select private.event_of_category(s.category_id) into ev from public.stages s where s.id = p_stage;
  if ev is null then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['head_judge']) then
    raise exception 'Only the organizer team or head judge can see the ranking.' using errcode = '42501';
  end if;
  return query select * from private.stage_ranking(p_stage);
end;
$$;

-- Judge by judge totals, for the organizer's full sheets view.
create function public.stage_sheets(p_stage uuid)
returns table (entry_id uuid, judge_id uuid, judge text, total numeric, dropped boolean)
language plpgsql stable security definer set search_path = public
as $$
declare
  ev uuid;
begin
  select private.event_of_category(s.category_id) into ev from public.stages s where s.id = p_stage;
  if ev is null then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['head_judge']) then
    raise exception 'Only the organizer team or head judge can see the sheets.' using errcode = '42501';
  end if;
  return query select * from private.stage_sheets(p_stage);
end;
$$;

-- What everyone may see of a scored category. Nothing until the organizer publishes. Placements
-- only, placements and totals, or also each judge's total, as chosen. Penalties and the head
-- judge's tie-break stay private. Returns the mode in every row so the page knows what it may show.
create function public.category_results(p_category uuid)
returns table (entry_id uuid, name text, place integer, tied boolean, total numeric, mode text, judges jsonb)
language plpgsql stable security definer set search_path = public
as $$
declare
  ev uuid;
  m text;
  stg uuid;
begin
  select c.event_id, c.results_mode into ev, m from public.categories c where c.id = p_category;
  if ev is null or m is null or m = 'none' or not private.event_visible(ev) then
    return;
  end if;
  select s.id into stg from public.stages s
  where s.category_id = p_category and s.kind <> 'bracket'
  order by (s.kind = 'final') desc, s.position, s.created_at limit 1;
  if stg is null then
    return;
  end if;
  return query
  select r.entry_id, r.name, r.place, r.tied,
    case when m in ('totals', 'full') then r.total end,
    m,
    case when m = 'full' then
      (select coalesce(jsonb_agg(jsonb_build_object('judge', sh.judge, 'total', sh.total, 'dropped', sh.dropped) order by sh.judge), '[]'::jsonb)
       from private.stage_sheets(stg) sh where sh.entry_id = r.entry_id)
    end
  from private.stage_ranking(stg) r
  where exists (select 1 from public.scores sc where sc.stage_id = stg and sc.entry_id = r.entry_id)
  order by r.place, r.name;
end;
$$;

revoke execute on function public.compute_stage_ranking(uuid), public.stage_sheets(uuid), public.category_results(uuid)
  from public, anon;
grant execute on function public.compute_stage_ranking(uuid), public.stage_sheets(uuid) to authenticated;
grant execute on function public.category_results(uuid) to anon, authenticated;
