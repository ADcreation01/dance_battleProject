-- Score sheets, penalties, stage ranking and auditions (JDG-4, STG-1..3, AUD-1, AUD-2, AUD-4).
--
-- A category's `judging` settings are read like this (the setup wizard writes them):
--   criteria        [{"name": "Technique", "weight": 2, "max": 10}, ...]   (weight 1 and max 10 if left out)
--   drop_high_low   true: drop each entry's highest and lowest judge total (needs 3 sheets or more)
--   tie_break       name of the criterion that breaks a tie first; the head judge breaks what is left
--   performance_seconds   audition time per artist (default 60)
--   decision_type   pass_fail | points | running_rank (auditions, default pass_fail)
--
-- `compute_stage_ranking` mirrors lib/scoring/ranking.ts. Both are tested against the same fixture.

-- ---------------------------------------------------------------------------------------------
-- Settings helpers
-- ---------------------------------------------------------------------------------------------

create function private.criteria_of(p_category uuid)
returns table (pos integer, name text, weight numeric, max_value numeric)
language sql stable security definer set search_path = public
as $$
  select
    (e.ord - 1)::integer,
    e.val ->> 'name',
    coalesce(case when jsonb_typeof(e.val -> 'weight') = 'number' then (e.val ->> 'weight')::numeric end, 1),
    coalesce(case when jsonb_typeof(e.val -> 'max') = 'number' then (e.val ->> 'max')::numeric end, 10)
  from public.categories c,
    jsonb_array_elements(
      case when jsonb_typeof(c.judging -> 'criteria') = 'array' then c.judging -> 'criteria' else '[]'::jsonb end
    ) with ordinality as e(val, ord)
  where c.id = p_category and e.val ->> 'name' is not null;
$$;

create function private.judging_bool(p_category uuid, p_key text, p_default boolean) returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (
      select case when jsonb_typeof(c.judging -> p_key) = 'boolean' then (c.judging ->> p_key)::boolean end
      from public.categories c where c.id = p_category
    ),
    p_default
  );
$$;

create function private.judging_text(p_category uuid, p_key text) returns text
language sql stable security definer set search_path = public
as $$
  select case when jsonb_typeof(c.judging -> p_key) = 'string' then c.judging ->> p_key end
  from public.categories c where c.id = p_category;
$$;

-- ---------------------------------------------------------------------------------------------
-- Penalties (STG-1): overtime, props, a fall
-- ---------------------------------------------------------------------------------------------

create table public.stage_penalties (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.stages (id) on delete cascade,
  entry_id uuid not null references public.entries (id) on delete cascade,
  kind text not null check (kind in ('overtime', 'props', 'fall', 'other')),
  points numeric(5, 2) not null check (points > 0 and points <= 100),
  set_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stage_id, entry_id, kind)
);

create index stage_penalties_entry_id_idx on public.stage_penalties (entry_id);

create trigger set_updated_at before update on public.stage_penalties
  for each row execute function public.set_updated_at();

alter table public.stage_penalties enable row level security;

grant select on public.stage_penalties to authenticated;

create policy stage_penalties_select_team_or_head_judge on public.stage_penalties
  for select to authenticated
  using (private.has_event_role(private.event_of_stage(stage_id), array['head_judge']));

-- Sets a penalty, or clears it when `p_points` is 0.
create function public.set_penalty(p_stage uuid, p_entry uuid, p_kind text, p_points numeric) returns void
language plpgsql security definer set search_path = public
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
  if not private.has_event_role(ev, array['head_judge']) then
    raise exception 'Only the organizer team or head judge can set a penalty.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.entries where id = p_entry and category_id = cat) then
    raise exception 'We could not find this entry in this stage.' using errcode = 'P0002';
  end if;
  if p_kind not in ('overtime', 'props', 'fall', 'other') then
    raise exception 'Pick overtime, props, fall or other.';
  end if;
  if p_points is null or p_points < 0 or p_points > 100 then
    raise exception 'Give points from 0 to 100.';
  end if;

  if p_points = 0 then
    delete from public.stage_penalties where stage_id = p_stage and entry_id = p_entry and kind = p_kind;
  else
    insert into public.stage_penalties (stage_id, entry_id, kind, points, set_by)
    values (p_stage, p_entry, p_kind, p_points, (select auth.uid()))
    on conflict (stage_id, entry_id, kind) do update
    set points = excluded.points, set_by = excluded.set_by;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Score sheet (JDG-4)
-- ---------------------------------------------------------------------------------------------

-- `p_scores` is {"Technique": 8, "Musicality": 7, ...} with every criterion of the category. Safe to
-- send again: the same client_id is counted once. A sheet that arrives after the stage has closed
-- gets status 'late', so the app can stop retrying it.
create function public.submit_scores(p_entry uuid, p_stage uuid, p_scores jsonb, p_client_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  st record;
  ent record;
  c record;
  k text;
  v numeric;
  total numeric := 0;
begin
  select id, category_id, status into st from public.stages where id = p_stage;
  if not found then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  if uid is null or not private.is_event_judge(private.event_of_category(st.category_id)) then
    raise exception 'You are not a judge for this event.' using errcode = '42501';
  end if;
  select category_id, status into ent from public.entries where id = p_entry;
  if not found or ent.category_id <> st.category_id or ent.status <> 'approved' then
    raise exception 'We could not find this entry in this stage.' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.scores where judge_id = uid and client_id = p_client_id) then
    return jsonb_build_object('status', 'duplicate');
  end if;
  if st.status <> 'live' then
    return jsonb_build_object('status', 'late');
  end if;
  if exists (
    select 1 from public.scores where stage_id = p_stage and entry_id = p_entry and judge_id = uid
  ) then
    return jsonb_build_object('status', 'already');
  end if;

  if p_scores is null or jsonb_typeof(p_scores) <> 'object' then
    raise exception 'Send the scores as an object.';
  end if;
  if not exists (select 1 from private.criteria_of(st.category_id)) then
    raise exception 'This category has no score sheet.';
  end if;
  for k in select jsonb_object_keys(p_scores) loop
    if not exists (select 1 from private.criteria_of(st.category_id) x where x.name = k) then
      raise exception 'We do not know the criterion %.', k;
    end if;
  end loop;
  for c in select * from private.criteria_of(st.category_id) order by pos loop
    if jsonb_typeof(p_scores -> c.name) is distinct from 'number' then
      raise exception 'Score every criterion before you submit.';
    end if;
    v := (p_scores ->> c.name)::numeric;
    if v < 0 or v > c.max_value then
      raise exception '% must be between 0 and %.', c.name, c.max_value;
    end if;
    total := total + v * c.weight;
  end loop;

  for c in select * from private.criteria_of(st.category_id) order by pos loop
    insert into public.scores (entry_id, stage_id, judge_id, criterion, value, client_id)
    values (p_entry, p_stage, uid, c.name, (p_scores ->> c.name)::numeric, p_client_id);
  end loop;
  return jsonb_build_object('status', 'saved', 'total', total);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Ranking a scored stage (STG-2, STG-3)
-- ---------------------------------------------------------------------------------------------

-- Weighted total per judge, average across judges (optionally without the highest and lowest),
-- minus penalties; ties go to the tie-break criterion, then to the head judge. What is still level
-- shares a place and is flagged `tied`, for the organizer to settle. Sheets that are not complete
-- are not counted. Entries nobody has scored are listed last with a total of 0.
create function public.compute_stage_ranking(p_stage uuid)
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
  if not private.has_event_role(ev, array['head_judge']) then
    raise exception 'Only the organizer team or head judge can see the ranking.' using errcode = '42501';
  end if;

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

-- ---------------------------------------------------------------------------------------------
-- Audition queue (AUD-1)
-- ---------------------------------------------------------------------------------------------

-- The host's "Call next": the artist on stage is done, the next waiting one comes up and the clock
-- starts. Returns who is on stage now, or null when the queue is finished.
create function public.call_next_audition(p_stage uuid) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  st record;
  ev uuid;
  nxt uuid;
  secs integer;
  ends timestamptz;
begin
  select id, category_id into st from public.stages where id = p_stage;
  if not found then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  ev := private.event_of_category(st.category_id);
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;

  update public.entries set queue_status = 'done'
  where category_id = st.category_id and queue_status = 'on_stage';
  select e.id into nxt from public.entries e
  where e.category_id = st.category_id and e.status = 'approved' and e.queue_status = 'waiting'
  order by e.queue_position nulls last, e.entry_no
  limit 1 for update;
  if nxt is not null then
    update public.entries set queue_status = 'on_stage' where id = nxt;
    secs := least(3600, greatest(10, private.judging_int(st.category_id, 'performance_seconds', 60)));
    ends := now() + make_interval(secs => secs);
  end if;
  update public.stages set status = 'live' where id = p_stage and status = 'pending';

  insert into public.live_state (event_id, category_id, battle_id, entry_id, screen, timer_ends_at)
  values (ev, st.category_id, null, nxt, 'audition', ends)
  on conflict (event_id) do update
  set category_id = excluded.category_id, battle_id = null, entry_id = excluded.entry_id,
      screen = 'audition', timer_ends_at = excluded.timer_ends_at, timer_paused_remaining = null,
      turn_side = null, turn_ends_at = null;
  return nxt;
end;
$$;

-- An artist who did not turn up goes to the end of the queue and can be called later.
create function public.mark_absent(p_entry uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  ev uuid := private.event_of_entry(p_entry);
  ent record;
begin
  if ev is null then
    raise exception 'We could not find this artist.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  select category_id, queue_status into ent from public.entries where id = p_entry and status = 'approved';
  if not found or ent.queue_status not in ('waiting', 'on_stage') then
    raise exception 'Only an artist who is waiting or on stage can be marked absent.';
  end if;

  update public.entries
  set queue_status = 'absent',
      queue_position = coalesce((select max(queue_position) from public.entries where category_id = ent.category_id), 0) + 1
  where id = p_entry;
  update public.live_state set entry_id = null, timer_ends_at = null, timer_paused_remaining = null
  where event_id = ev and entry_id = p_entry;
end;
$$;

-- An absent artist arrives late and goes back in the queue.
create function public.reinstate_absent(p_entry uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  ev uuid := private.event_of_entry(p_entry);
begin
  if ev is null then
    raise exception 'We could not find this artist.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  update public.entries set queue_status = 'waiting' where id = p_entry and queue_status = 'absent';
  if not found then
    raise exception 'This artist is not marked absent.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Audition decisions (AUD-2, AUD-4)
-- ---------------------------------------------------------------------------------------------

-- `p_decision` depends on the category's decision_type:
--   pass_fail     {"decision": "pass"}      or "fail"
--   points        {"points": 85}            0 to 100
--   running_rank  {"rank_position": 2}      the artist's place in the judge's own ordered list
-- A running rank can be sent again as the judge reorders the list; the other types are final.
create function public.submit_audition_decision(p_entry uuid, p_stage uuid, p_decision jsonb, p_client_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  st record;
  ent record;
  kind text;
  d text;
  pts integer;
  rk integer;
  existing uuid;
begin
  select id, category_id, status into st from public.stages where id = p_stage;
  if not found then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  if uid is null or not private.is_event_judge(private.event_of_category(st.category_id)) then
    raise exception 'You are not a judge for this event.' using errcode = '42501';
  end if;
  select category_id, status, queue_status into ent from public.entries where id = p_entry;
  if not found or ent.category_id <> st.category_id or ent.status <> 'approved' then
    raise exception 'We could not find this artist in this stage.' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.audition_decisions where judge_id = uid and client_id = p_client_id) then
    return jsonb_build_object('status', 'duplicate');
  end if;
  if st.status <> 'live' then
    return jsonb_build_object('status', 'late');
  end if;
  if ent.queue_status = 'absent' then
    raise exception 'This artist did not perform.';
  end if;
  if ent.queue_status = 'waiting' then
    raise exception 'This artist has not performed yet.';
  end if;
  if p_decision is null or jsonb_typeof(p_decision) <> 'object' then
    raise exception 'Send the decision as an object.';
  end if;

  kind := coalesce(private.judging_text(st.category_id, 'decision_type'), 'pass_fail');
  if kind = 'pass_fail' then
    d := case when jsonb_typeof(p_decision -> 'decision') = 'string' then p_decision ->> 'decision' end;
    if d is null or d not in ('pass', 'fail') then
      raise exception 'Choose pass or fail.';
    end if;
  elsif kind = 'points' then
    pts := case when jsonb_typeof(p_decision -> 'points') = 'number' then (p_decision ->> 'points')::numeric::integer end;
    if pts is null or pts < 0 or pts > 100 then
      raise exception 'Give points from 0 to 100.';
    end if;
  else
    rk := case when jsonb_typeof(p_decision -> 'rank_position') = 'number' then (p_decision ->> 'rank_position')::numeric::integer end;
    if rk is null or rk < 1 then
      raise exception 'Give a rank of 1 or more.';
    end if;
  end if;

  select id into existing from public.audition_decisions
  where stage_id = p_stage and entry_id = p_entry and judge_id = uid;
  if found then
    if kind <> 'running_rank' then
      return jsonb_build_object('status', 'already');
    end if;
    update public.audition_decisions set rank_position = rk, client_id = p_client_id where id = existing;
    return jsonb_build_object('status', 'updated');
  end if;

  insert into public.audition_decisions (entry_id, stage_id, judge_id, decision, points, rank_position, client_id)
  values (p_entry, p_stage, uid, d, pts, rk, p_client_id);
  return jsonb_build_object('status', 'saved');
end;
$$;

-- Combines the judges' decisions (AUD-4). Pass or fail: most judges decide, the head judge breaks a
-- split. Points: averaged. Running rank: average position. For points and rank the head judge also
-- breaks a tie. `score` is the number of passes, the average points, or the average position.
create function public.compute_audition_result(p_stage uuid)
returns table (entry_id uuid, name text, outcome text, score numeric, place integer)
language plpgsql stable security definer set search_path = public
as $$
declare
  cat uuid;
  ev uuid;
  kind text;
  head uuid;
begin
  select category_id into cat from public.stages where id = p_stage;
  if cat is null then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  ev := private.event_of_category(cat);
  if not private.has_event_role(ev, array['head_judge']) then
    raise exception 'Only the organizer team or head judge can see the result.' using errcode = '42501';
  end if;
  kind := coalesce(private.judging_text(cat, 'decision_type'), 'pass_fail');
  select s.user_id into head from public.event_staff s
  where s.event_id = ev and s.role = 'head_judge' and s.status = 'active'
  order by s.user_id limit 1;

  if kind = 'pass_fail' then
    return query
    with d as (
      select ad.entry_id as eid,
        count(*) filter (where ad.decision = 'pass') as passes,
        count(*) filter (where ad.decision = 'fail') as fails,
        max(case when ad.judge_id = head then ad.decision end) as head_decision
      from public.audition_decisions ad where ad.stage_id = p_stage group by ad.entry_id
    )
    select d.eid,
      (select coalesce(pr.name, crw.name) from public.entries e
        left join public.profiles pr on pr.id = e.user_id
        left join public.crews crw on crw.id = e.crew_id where e.id = d.eid),
      case when d.passes > d.fails then 'pass' when d.fails > d.passes then 'fail'
        else coalesce(d.head_decision, 'undecided') end,
      d.passes::numeric,
      null::integer
    from d
    order by 2;
  elsif kind = 'points' then
    return query
    with d as (
      select ad.entry_id as eid, avg(ad.points) as avg_value,
        max(case when ad.judge_id = head then ad.points end) as head_value
      from public.audition_decisions ad where ad.stage_id = p_stage group by ad.entry_id
    )
    select d.eid,
      (select coalesce(pr.name, crw.name) from public.entries e
        left join public.profiles pr on pr.id = e.user_id
        left join public.crews crw on crw.id = e.crew_id where e.id = d.eid),
      'scored',
      round(d.avg_value, 2),
      (rank() over (order by d.avg_value desc, d.head_value desc nulls last))::integer
    from d
    order by 5, 2;
  else
    return query
    with d as (
      select ad.entry_id as eid, avg(ad.rank_position) as avg_value,
        max(case when ad.judge_id = head then ad.rank_position end) as head_value
      from public.audition_decisions ad where ad.stage_id = p_stage group by ad.entry_id
    )
    select d.eid,
      (select coalesce(pr.name, crw.name) from public.entries e
        left join public.profiles pr on pr.id = e.user_id
        left join public.crews crw on crw.id = e.crew_id where e.id = d.eid),
      'ranked',
      round(d.avg_value, 2),
      (rank() over (order by d.avg_value asc, d.head_value asc nulls last))::integer
    from d
    order by 5, 2;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------------------------

revoke execute on function
  public.set_penalty(uuid, uuid, text, numeric),
  public.submit_scores(uuid, uuid, jsonb, uuid),
  public.compute_stage_ranking(uuid),
  public.call_next_audition(uuid),
  public.mark_absent(uuid),
  public.reinstate_absent(uuid),
  public.submit_audition_decision(uuid, uuid, jsonb, uuid),
  public.compute_audition_result(uuid)
  from public, anon;

grant execute on function
  public.set_penalty(uuid, uuid, text, numeric),
  public.submit_scores(uuid, uuid, jsonb, uuid),
  public.compute_stage_ranking(uuid),
  public.call_next_audition(uuid),
  public.mark_absent(uuid),
  public.reinstate_absent(uuid),
  public.submit_audition_decision(uuid, uuid, jsonb, uuid),
  public.compute_audition_result(uuid)
  to authenticated;
