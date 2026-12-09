-- Brackets, battle votes, round closing, no-shows and the live state (BAT-2, BAT-3, BAT-5, JDG-3,
-- JDG-5, LIVE-1). All writes go through functions that check the caller's role on the event.
--
-- Rules the functions follow (mirrored in lib/battle/run.ts, same cases in both tests):
--  * A round is won by the side with more votes. Equal sides, or more tie votes than either side,
--    is a tied round.
--  * A battle is won by the first side to win more than half of its rounds. Tied rounds win nothing.
--  * If nobody has won after all rounds, extension rounds follow, up to `max_extensions` in the
--    category's judging settings (default 3). After that the organizer picks the winner.
--  * A round closes by itself when every judge has voted, and then every vote of that round becomes
--    readable at once. Until then a judge reads only their own vote.

-- ---------------------------------------------------------------------------------------------
-- Round results (public once the round is closed) and who may read votes
-- ---------------------------------------------------------------------------------------------

create table public.battle_rounds (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.battles (id) on delete cascade,
  round integer not null check (round >= 1),
  a_votes integer not null check (a_votes >= 0),
  b_votes integer not null check (b_votes >= 0),
  tie_votes integer not null check (tie_votes >= 0),
  result text not null check (result in ('a', 'b', 'tie')),
  closed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (battle_id, round)
);

create trigger set_updated_at before update on public.battle_rounds
  for each row execute function public.set_updated_at();

alter table public.battle_rounds enable row level security;

grant select on public.battle_rounds to anon, authenticated;

create policy battle_rounds_select_public on public.battle_rounds for select to anon, authenticated
  using (
    private.event_visible(private.event_of_battle(battle_id))
    or private.is_event_team(private.event_of_battle(battle_id))
  );

-- A round's votes are readable by everyone once that round is closed.
create function private.round_closed(p_battle uuid, p_round integer) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.battle_rounds where battle_id = p_battle and round = p_round
  );
$$;

drop policy votes_select_own_or_revealed on public.votes;
create policy votes_select_own_or_revealed on public.votes for select to anon, authenticated
  using (
    judge_id = (select auth.uid())
    or (
      private.round_closed(battle_id, round)
      and private.event_visible(private.event_of_battle(battle_id))
    )
  );

drop function private.votes_revealed(uuid);

-- ---------------------------------------------------------------------------------------------
-- Small helpers
-- ---------------------------------------------------------------------------------------------

create function private.is_event_judge(p_event uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.event_staff s
    where s.event_id = p_event and s.user_id = (select auth.uid())
      and s.status = 'active' and s.role in ('judge', 'head_judge')
  );
$$;

create function private.judge_count(p_event uuid) returns integer
language sql stable security definer set search_path = public
as $$
  select count(*)::integer from public.event_staff s
  where s.event_id = p_event and s.status = 'active' and s.role in ('judge', 'head_judge');
$$;

-- A whole-number setting from a category's judging settings, or the default.
create function private.judging_int(p_category uuid, p_key text, p_default integer) returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (
      select case when jsonb_typeof(c.judging -> p_key) = 'number'
        then (c.judging ->> p_key)::numeric::integer end
      from public.categories c where c.id = p_category
    ),
    p_default
  );
$$;

-- Where the winner of bracket slot `p_slot` goes in a bracket of `p_size` entries. Slots count
-- from 0: the first round takes slots 0..size/2-1, the next round follows, the final is last.
-- Returns nothing for the final.
create function private.bracket_next(p_size integer, p_slot integer)
returns table (next_slot integer, side text)
language plpgsql immutable
as $$
declare
  lvl_start integer := 0;
  width integer := p_size / 2;
begin
  while p_slot >= lvl_start + width loop
    lvl_start := lvl_start + width;
    width := width / 2;
  end loop;
  if width = 1 then
    return;
  end if;
  next_slot := lvl_start + width + (p_slot - lvl_start) / 2;
  side := case when (p_slot - lvl_start) % 2 = 0 then 'a' else 'b' end;
  return next;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Finishing a battle and moving the winner on. These run only inside the functions below.
-- ---------------------------------------------------------------------------------------------

create function private.auto_walkover(p_battle uuid) returns void
language plpgsql set search_path = public
as $$
declare
  b record;
  status_a text;
  status_b text;
begin
  select status, entry_a, entry_b into b from public.battles where id = p_battle;
  if b.status = 'decided' or b.entry_a is null or b.entry_b is null then
    return;
  end if;
  select status into status_a from public.entries where id = b.entry_a;
  select status into status_b from public.entries where id = b.entry_b;
  if status_a = 'no_show' and status_b <> 'no_show' then
    perform private.finish_battle(p_battle, b.entry_b, true);
  elsif status_b = 'no_show' and status_a <> 'no_show' then
    perform private.finish_battle(p_battle, b.entry_a, true);
  end if;
end;
$$;

create function private.finish_battle(p_battle uuid, p_winner uuid, p_walkover boolean) returns void
language plpgsql set search_path = public
as $$
declare
  b record;
  stage_kind text;
  total integer;
  nx record;
  target uuid;
begin
  update public.battles
  set winner = p_winner, status = 'decided', walkover = p_walkover, reveal = true
  where id = p_battle
  returning stage_id, slot into b;

  select kind into stage_kind from public.stages where id = b.stage_id;
  if stage_kind <> 'bracket' then
    return;
  end if;

  select count(*) + 1 into total from public.battles where stage_id = b.stage_id;
  select * into nx from private.bracket_next(total, b.slot);
  if nx.next_slot is null then
    update public.stages set status = 'done' where id = b.stage_id;
    return;
  end if;

  update public.battles
  set entry_a = case when nx.side = 'a' then p_winner else entry_a end,
      entry_b = case when nx.side = 'b' then p_winner else entry_b end
  where stage_id = b.stage_id and slot = nx.next_slot
  returning id into target;
  perform private.auto_walkover(target);
end;
$$;

-- Counts the votes of the current round, stores the result, shows the votes and, if a side has now
-- won more than half the rounds, finishes the battle. The caller has the battle row locked.
create function private.close_round(p_battle uuid) returns void
language plpgsql set search_path = public
as $$
declare
  b record;
  votes_a integer;
  votes_b integer;
  votes_tie integer;
  outcome text;
  need integer;
  wins_a integer;
  wins_b integer;
  winner uuid;
begin
  select status, reveal, current_round, rounds, entry_a, entry_b
  into b from public.battles where id = p_battle;
  if b.status <> 'live' or b.reveal then
    return;
  end if;

  select count(*) filter (where choice = 'a'),
         count(*) filter (where choice = 'b'),
         count(*) filter (where choice = 'tie')
  into votes_a, votes_b, votes_tie
  from public.votes where battle_id = p_battle and round = b.current_round;

  outcome := case
    when votes_tie > votes_a and votes_tie > votes_b then 'tie'
    when votes_a = votes_b then 'tie'
    when votes_a > votes_b then 'a'
    else 'b'
  end;

  insert into public.battle_rounds (battle_id, round, a_votes, b_votes, tie_votes, result)
  values (p_battle, b.current_round, votes_a, votes_b, votes_tie, outcome)
  on conflict (battle_id, round) do nothing;
  update public.battles set reveal = true where id = p_battle;

  need := b.rounds / 2 + 1;
  select count(*) filter (where result = 'a'), count(*) filter (where result = 'b')
  into wins_a, wins_b from public.battle_rounds where battle_id = p_battle;
  if wins_a >= need then
    winner := b.entry_a;
  elsif wins_b >= need then
    winner := b.entry_b;
  end if;
  if winner is not null then
    perform private.finish_battle(p_battle, winner, false);
  end if;
end;
$$;

revoke execute on function
  private.auto_walkover(uuid),
  private.finish_battle(uuid, uuid, boolean),
  private.close_round(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Bracket (BAT-2)
-- ---------------------------------------------------------------------------------------------

-- `p_entries` lists the entries in seed order: first is seed 1. Standard seeding puts seed 1
-- against the lowest seed, and 1 and 2 can only meet in the final. Calling it again before the
-- first battle starts reseeds the bracket.
create function public.seed_bracket(p_stage uuid, p_entries uuid[]) returns void
language plpgsql security definer set search_path = public
as $$
declare
  st record;
  n integer := coalesce(array_length(p_entries, 1), 0);
  seeds integer[] := array[1, 2];
  grown integer[];
  m integer := 2;
  x integer;
  i integer;
  regular integer;
  final_rounds integer;
begin
  select id, category_id, kind, status into st from public.stages where id = p_stage;
  if not found then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  if not private.is_event_team(private.event_of_category(st.category_id)) then
    raise exception 'Only the organizer team can seed a bracket.' using errcode = '42501';
  end if;
  if st.kind <> 'bracket' then
    raise exception 'This stage is not a bracket.';
  end if;
  if st.status <> 'pending'
    or exists (select 1 from public.battles where stage_id = p_stage and status <> 'pending') then
    raise exception 'The bracket has already started.';
  end if;
  if n not in (4, 8, 16, 32) then
    raise exception 'Pick 4, 8, 16 or 32 entries for a bracket.';
  end if;
  if (select count(distinct e) from unnest(p_entries) e) <> n then
    raise exception 'Each entry can be in the bracket only once.';
  end if;
  if (
    select count(*) from public.entries
    where id = any (p_entries) and category_id = st.category_id and status = 'approved'
  ) <> n then
    raise exception 'Only approved entries from this category can be seeded.';
  end if;

  -- Seed order of the first round, for example 1v8, 4v5, 2v7, 3v6 for eight entries.
  while m < n loop
    m := m * 2;
    grown := '{}';
    foreach x in array seeds loop
      grown := grown || x || (m + 1 - x);
    end loop;
    seeds := grown;
  end loop;

  delete from public.battles where stage_id = p_stage;
  update public.entries set seed = null where category_id = st.category_id and seed is not null;
  for i in 1 .. n loop
    update public.entries set seed = i where id = p_entries[i];
  end loop;
  update public.stages set size = n where id = p_stage;

  regular := least(9, greatest(1, private.judging_int(st.category_id, 'rounds', 2)));
  final_rounds := least(9, greatest(1, private.judging_int(st.category_id, 'final_rounds', 3)));
  for i in 0 .. n / 2 - 1 loop
    insert into public.battles (stage_id, slot, entry_a, entry_b, rounds)
    values (p_stage, i, p_entries[seeds[2 * i + 1]], p_entries[seeds[2 * i + 2]], regular);
  end loop;
  for i in n / 2 .. n - 2 loop
    insert into public.battles (stage_id, slot, rounds)
    values (p_stage, i, case when i = n - 2 then final_rounds else regular end);
  end loop;
end;
$$;

-- Swaps two entries of the first round before the bracket starts.
create function public.swap_bracket_entries(p_stage uuid, p_entry_a uuid, p_entry_b uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  cat uuid;
  hits integer;
begin
  select category_id into cat from public.stages where id = p_stage;
  if cat is null then
    raise exception 'We could not find this stage.' using errcode = 'P0002';
  end if;
  if not private.is_event_team(private.event_of_category(cat)) then
    raise exception 'Only the organizer team can change a bracket.' using errcode = '42501';
  end if;
  if exists (select 1 from public.battles where stage_id = p_stage and status <> 'pending') then
    raise exception 'The bracket has already started.';
  end if;
  select count(*) into hits from public.battles
  where stage_id = p_stage and (entry_a in (p_entry_a, p_entry_b) or entry_b in (p_entry_a, p_entry_b));
  if p_entry_a = p_entry_b or hits = 0 then
    raise exception 'Pick two different entries from the bracket.';
  end if;
  update public.battles
  set entry_a = case when entry_a = p_entry_a then p_entry_b when entry_a = p_entry_b then p_entry_a else entry_a end,
      entry_b = case when entry_b = p_entry_a then p_entry_b when entry_b = p_entry_b then p_entry_a else entry_b end
  where stage_id = p_stage;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Running a battle (LIVE-1, BAT-3, BAT-5)
-- ---------------------------------------------------------------------------------------------

create function public.start_battle(p_battle uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  b record;
  ev uuid := private.event_of_battle(p_battle);
begin
  if ev is null then
    raise exception 'We could not find this battle.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  select b0.stage_id, b0.status, b0.entry_a, b0.entry_b, s.category_id
  into b from public.battles b0 join public.stages s on s.id = b0.stage_id
  where b0.id = p_battle for update of b0;
  if b.status <> 'pending' then
    raise exception 'This battle has already started.';
  end if;
  if b.entry_a is null or b.entry_b is null then
    raise exception 'Both sides must be known before the battle starts.';
  end if;

  update public.battles set status = 'live', current_round = 1, reveal = false where id = p_battle;
  update public.stages set status = 'live' where id = b.stage_id and status = 'pending';
  insert into public.live_state (event_id, category_id, battle_id, entry_id, screen, round)
  values (ev, b.category_id, p_battle, null, 'battle', 1)
  on conflict (event_id) do update
  set category_id = excluded.category_id, battle_id = excluded.battle_id, entry_id = null,
      screen = 'battle', round = 1, timer_ends_at = null, timer_paused_remaining = null,
      turn_side = null, turn_ends_at = null;
end;
$$;

-- A judge's vote for the current round. Safe to send again: the same client_id is counted once.
-- A vote that arrives after the round has moved on (for example sent late from a phone that was
-- offline) is answered with status 'late' and is not counted, so the app can stop retrying it.
create function public.submit_vote(p_battle uuid, p_round integer, p_choice text, p_client_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ev uuid := private.event_of_battle(p_battle);
  b record;
  in_count integer;
begin
  if ev is null then
    raise exception 'We could not find this battle.' using errcode = 'P0002';
  end if;
  if uid is null or not private.is_event_judge(ev) then
    raise exception 'You are not a judge for this event.' using errcode = '42501';
  end if;
  if p_choice not in ('a', 'b', 'tie') then
    raise exception 'Pick left, right or tie.';
  end if;

  select status, current_round, reveal into b from public.battles where id = p_battle for update;

  if exists (select 1 from public.votes where judge_id = uid and client_id = p_client_id) then
    return jsonb_build_object('status', 'duplicate');
  end if;
  if b.status <> 'live' or p_round <> b.current_round or b.reveal then
    return jsonb_build_object('status', 'late');
  end if;
  if exists (
    select 1 from public.votes where battle_id = p_battle and round = p_round and judge_id = uid
  ) then
    return jsonb_build_object('status', 'already');
  end if;

  insert into public.votes (battle_id, round, judge_id, choice, client_id)
  values (p_battle, p_round, uid, p_choice, p_client_id);

  select count(*) into in_count from public.votes where battle_id = p_battle and round = p_round;
  if in_count >= private.judge_count(ev) then
    perform private.close_round(p_battle);
  end if;
  return jsonb_build_object('status', 'saved');
end;
$$;

-- How many judges have voted this round, without showing what they voted.
create function public.battle_progress(p_battle uuid) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  ev uuid := private.event_of_battle(p_battle);
  b record;
begin
  if ev is null then
    raise exception 'We could not find this battle.' using errcode = 'P0002';
  end if;
  if not (private.is_event_judge(ev) or private.has_event_role(ev, array['host'])) then
    raise exception 'Only the judges and the organizer team can see this.' using errcode = '42501';
  end if;
  select current_round, reveal, status into b from public.battles where id = p_battle;
  return jsonb_build_object(
    'round', b.current_round,
    'revealed', b.reveal,
    'status', b.status,
    'votes_in', (select count(*) from public.votes where battle_id = p_battle and round = b.current_round),
    'judges', private.judge_count(ev)
  );
end;
$$;

-- The host closes the round with the votes that are in, for example when a judge has left.
create function public.close_round(p_battle uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  ev uuid := private.event_of_battle(p_battle);
begin
  if ev is null then
    raise exception 'We could not find this battle.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  perform 1 from public.battles where id = p_battle for update;
  if (select status from public.battles where id = p_battle) <> 'live' then
    raise exception 'This battle is not live.';
  end if;
  perform private.close_round(p_battle);
end;
$$;

-- Moves a closed, undecided battle on to its next round (an extension round once the regular
-- rounds are used up).
create function public.next_round(p_battle uuid) returns integer
language plpgsql security definer set search_path = public
as $$
declare
  ev uuid := private.event_of_battle(p_battle);
  b record;
  cat uuid;
  limit_round integer;
begin
  if ev is null then
    raise exception 'We could not find this battle.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  select b0.status, b0.reveal, b0.current_round, b0.rounds, s.category_id
  into b from public.battles b0 join public.stages s on s.id = b0.stage_id
  where b0.id = p_battle for update of b0;
  if b.status <> 'live' or not b.reveal then
    raise exception 'Close the current round first.';
  end if;
  limit_round := b.rounds + least(9, greatest(0, private.judging_int(b.category_id, 'max_extensions', 3)));
  if b.current_round >= limit_round then
    raise exception 'The extension rounds are used up. Pick the winner.';
  end if;

  update public.battles set current_round = b.current_round + 1, reveal = false where id = p_battle;
  update public.live_state set round = b.current_round + 1, timer_ends_at = null, timer_paused_remaining = null
  where event_id = ev and battle_id = p_battle;
  return b.current_round + 1;
end;
$$;

-- The organizer picks the winner by hand, for example after the extension rounds.
create function public.decide_battle(p_battle uuid, p_winner uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  ev uuid := private.event_of_battle(p_battle);
  b record;
begin
  if ev is null then
    raise exception 'We could not find this battle.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  select status, entry_a, entry_b into b from public.battles where id = p_battle for update;
  if b.status = 'decided' then
    raise exception 'This battle already has a winner.';
  end if;
  if p_winner is null or p_winner not in (coalesce(b.entry_a, p_winner), coalesce(b.entry_b, p_winner))
    or b.entry_a is null or b.entry_b is null then
    raise exception 'Pick one of the two entries in this battle.';
  end if;
  perform private.finish_battle(p_battle, p_winner, false);
end;
$$;

-- BAT-5: an entry that did not turn up. The opponent goes through by walkover.
create function public.mark_no_show(p_entry uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  ev uuid := private.event_of_entry(p_entry);
  b record;
begin
  if ev is null then
    raise exception 'We could not find this entry.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(ev, array['host']) then
    raise exception 'Only the organizer team or host can do this.' using errcode = '42501';
  end if;
  update public.entries set status = 'no_show' where id = p_entry and status = 'approved';
  if not found then
    raise exception 'Only an approved entry can be marked as a no-show.';
  end if;
  for b in
    select id from public.battles where (entry_a = p_entry or entry_b = p_entry) and status <> 'decided'
  loop
    perform private.auto_walkover(b.id);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Live state (LIVE-1): what every judge phone and the battle screen follow
-- ---------------------------------------------------------------------------------------------

-- `p_patch` may hold: category_id, battle_id, entry_id, screen, round, timer_ends_at,
-- timer_paused_remaining, turn_side, turn_ends_at. A key set to null clears that field.
create function public.set_live_state(p_event uuid, p_patch jsonb) returns void
language plpgsql security definer set search_path = public
as $$
declare
  k text;
  allowed text[] := array[
    'category_id', 'battle_id', 'entry_id', 'screen', 'round',
    'timer_ends_at', 'timer_paused_remaining', 'turn_side', 'turn_ends_at'
  ];
  cat uuid;
  bat uuid;
  ent uuid;
begin
  if not private.has_event_role(p_event, array['host']) then
    raise exception 'Only the organizer team or host can run the show.' using errcode = '42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'Send the changes as an object.';
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any (allowed)) then
      raise exception 'We do not know the field %.', k;
    end if;
  end loop;

  cat := nullif(p_patch ->> 'category_id', '')::uuid;
  bat := nullif(p_patch ->> 'battle_id', '')::uuid;
  ent := nullif(p_patch ->> 'entry_id', '')::uuid;
  if cat is not null and private.event_of_category(cat) is distinct from p_event then
    raise exception 'That category is not in this event.';
  end if;
  if bat is not null and private.event_of_battle(bat) is distinct from p_event then
    raise exception 'That battle is not in this event.';
  end if;
  if ent is not null and private.event_of_entry(ent) is distinct from p_event then
    raise exception 'That entry is not in this event.';
  end if;

  insert into public.live_state (event_id) values (p_event) on conflict (event_id) do nothing;
  update public.live_state set
    category_id = case when p_patch ? 'category_id' then cat else category_id end,
    battle_id = case when p_patch ? 'battle_id' then bat else battle_id end,
    entry_id = case when p_patch ? 'entry_id' then ent else entry_id end,
    screen = case when p_patch ? 'screen' then p_patch ->> 'screen' else screen end,
    round = case when p_patch ? 'round' then (p_patch ->> 'round')::integer else round end,
    timer_ends_at = case when p_patch ? 'timer_ends_at' then (p_patch ->> 'timer_ends_at')::timestamptz else timer_ends_at end,
    timer_paused_remaining = case when p_patch ? 'timer_paused_remaining' then (p_patch ->> 'timer_paused_remaining')::integer else timer_paused_remaining end,
    turn_side = case when p_patch ? 'turn_side' then p_patch ->> 'turn_side' else turn_side end,
    turn_ends_at = case when p_patch ? 'turn_ends_at' then (p_patch ->> 'turn_ends_at')::timestamptz else turn_ends_at end
  where event_id = p_event;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Who may call what (new functions are open to everyone until closed), and Realtime for the screens
-- that follow the show
-- ---------------------------------------------------------------------------------------------

revoke execute on function
  public.seed_bracket(uuid, uuid[]),
  public.swap_bracket_entries(uuid, uuid, uuid),
  public.start_battle(uuid),
  public.submit_vote(uuid, integer, text, uuid),
  public.battle_progress(uuid),
  public.close_round(uuid),
  public.next_round(uuid),
  public.decide_battle(uuid, uuid),
  public.mark_no_show(uuid),
  public.set_live_state(uuid, jsonb)
  from public, anon;

grant execute on function
  public.seed_bracket(uuid, uuid[]),
  public.swap_bracket_entries(uuid, uuid, uuid),
  public.start_battle(uuid),
  public.submit_vote(uuid, integer, text, uuid),
  public.battle_progress(uuid),
  public.close_round(uuid),
  public.next_round(uuid),
  public.decide_battle(uuid, uuid),
  public.mark_no_show(uuid),
  public.set_live_state(uuid, jsonb)
  to authenticated;

alter publication supabase_realtime add table public.live_state, public.battles, public.battle_rounds;
