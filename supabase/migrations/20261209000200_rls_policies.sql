-- Who can read and write what (permissions table in the feature plan, docs/architecture.md section 4).
--
-- Rules this file follows:
--  * Reading is decided by the policies below.
--  * Writes that touch money, tickets, check-ins, votes, scores, battles or live_state have NO write
--    grant or policy: they only happen through the security definer functions in the next migration.
--  * Where a column must stay out of a user's hands (status, hidden, roles), the grant lists only the
--    columns the user may set.
--  * Policy names are <table>_<action>_<who>.

-- ---------------------------------------------------------------------------------------------
-- Start from nothing, then grant back
-- ---------------------------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

-- Public pages read these without logging in.
grant select on
  public.profiles, public.crews, public.crew_members, public.events, public.categories,
  public.stages, public.battles, public.live_state, public.votes, public.scores,
  public.audition_decisions
  to anon;

grant select on
  public.profiles, public.user_roles, public.organizers, public.crews, public.crew_members,
  public.events, public.event_codes, public.event_staff, public.categories, public.entries,
  public.payments, public.tickets, public.stages, public.battles, public.votes, public.scores,
  public.audition_decisions, public.live_state, public.leads, public.audit_log
  to authenticated;

-- What a signed-in person may set directly. Everything else goes through a function.
grant update (name, handle, city, bio, styles, avatar_url, banner_url, socials) on public.profiles to authenticated;
grant insert (owner_id, name, city, phone, social, upi_id) on public.organizers to authenticated;
grant update (name, city, phone, social, upi_id, upi_qr_url, bank) on public.organizers to authenticated;
grant insert (name, slug, logo_url, city, styles, captain_id) on public.crews to authenticated;
grant update (name, logo_url, city, styles) on public.crews to authenticated;
grant delete on public.crews to authenticated;
grant delete on public.crew_members to authenticated;
grant insert (organizer_id, title, slug, poster_url, venue, city, about, starts_at, ends_at) on public.events to authenticated;
grant update (title, slug, poster_url, venue, city, about, starts_at, ends_at, status, cancel_reason) on public.events to authenticated;
grant delete on public.events to authenticated;
grant insert (event_id, user_id, invited_email, role) on public.event_staff to authenticated;
grant update (role) on public.event_staff to authenticated;
grant delete on public.event_staff to authenticated;
grant insert (event_id, name, format, entry_size, price_paise, capacity, age_min, age_max, closes_at, judging, results_mode, position)
  on public.categories to authenticated;
grant update (name, format, entry_size, price_paise, capacity, age_min, age_max, closes_at, judging, results_mode, position)
  on public.categories to authenticated;
grant delete on public.categories to authenticated;
grant update (seed, queue_position, queue_status) on public.entries to authenticated;
grant insert (category_id, kind, size, position) on public.stages to authenticated;
grant update (kind, size, position, status) on public.stages to authenticated;
grant delete on public.stages to authenticated;
grant update (status) on public.leads to authenticated;

-- ---------------------------------------------------------------------------------------------
-- A few more helpers
-- ---------------------------------------------------------------------------------------------

-- The caller owns the organizer account that runs the event (not just a co-organizer).
create function private.owns_event_organizer(p_event uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.events e join public.organizers o on o.id = e.organizer_id
    where e.id = p_event and o.owner_id = (select auth.uid()) and o.status = 'approved'
  );
$$;

grant execute on function private.owns_event_organizer(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------------------------

create policy profiles_select_public on public.profiles for select to anon, authenticated
  using (not hidden or id = (select auth.uid()) or private.is_super_admin());

create policy profiles_update_owner on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- user_roles: read your own; roles are granted by functions
-- ---------------------------------------------------------------------------------------------

create policy user_roles_select_owner on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_super_admin());

-- ---------------------------------------------------------------------------------------------
-- organizers: phone, UPI and bank details are private to the owner and the super admin.
-- Public pages read the public_organizers view below.
-- ---------------------------------------------------------------------------------------------

create policy organizers_select_owner on public.organizers for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_super_admin());

create policy organizers_insert_owner on public.organizers for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy organizers_update_owner on public.organizers for update to authenticated
  using (owner_id = (select auth.uid()) and status in ('pending', 'approved'))
  with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- crews and members
-- ---------------------------------------------------------------------------------------------

create policy crews_select_public on public.crews for select to anon, authenticated using (true);

create policy crews_insert_captain on public.crews for insert to authenticated
  with check (captain_id = (select auth.uid()));

create policy crews_update_captain on public.crews for update to authenticated
  using (captain_id = (select auth.uid())) with check (captain_id = (select auth.uid()));

create policy crews_delete_captain on public.crews for delete to authenticated
  using (captain_id = (select auth.uid()));

create policy crew_members_select_public on public.crew_members for select to anon, authenticated
  using (status = 'active' or user_id = (select auth.uid()) or private.is_crew_captain(crew_id));

create policy crew_members_delete_captain_or_self on public.crew_members for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_crew_captain(crew_id));

-- ---------------------------------------------------------------------------------------------
-- events and what hangs off them
-- ---------------------------------------------------------------------------------------------

create policy events_select_public on public.events for select to anon, authenticated
  using ((status <> 'draft' and not hidden) or private.is_event_team(id) or private.is_super_admin());

create policy events_insert_organizer on public.events for insert to authenticated
  with check (private.owns_organizer(organizer_id));

create policy events_update_team on public.events for update to authenticated
  using (private.is_event_team(id)) with check (private.is_event_team(id));

-- An event can be deleted only before its first registration (EVT-5).
create policy events_delete_team on public.events for delete to authenticated
  using (private.is_event_team(id) and not private.event_has_entries(id));

create policy event_codes_select_team on public.event_codes for select to authenticated
  using (private.is_event_team(event_id));

create policy event_staff_select_team_or_self on public.event_staff for select to authenticated
  using (user_id = (select auth.uid()) or private.is_event_team(event_id));

-- Only the organizer who owns the event can name a co-organizer.
create policy event_staff_insert_team on public.event_staff for insert to authenticated
  with check (
    private.is_event_team(event_id)
    and (role <> 'co_organizer' or private.owns_event_organizer(event_id))
  );

create policy event_staff_update_team on public.event_staff for update to authenticated
  using (private.is_event_team(event_id))
  with check (
    private.is_event_team(event_id)
    and (role <> 'co_organizer' or private.owns_event_organizer(event_id))
  );

create policy event_staff_delete_team on public.event_staff for delete to authenticated
  using (private.is_event_team(event_id));

create policy categories_select_public on public.categories for select to anon, authenticated
  using (private.event_visible(event_id) or private.is_event_team(event_id));

create policy categories_insert_team on public.categories for insert to authenticated
  with check (private.is_event_team(event_id));

create policy categories_update_team on public.categories for update to authenticated
  using (private.is_event_team(event_id)) with check (private.is_event_team(event_id));

create policy categories_delete_team on public.categories for delete to authenticated
  using (private.is_event_team(event_id) and not private.category_has_entries(id));

-- ---------------------------------------------------------------------------------------------
-- entries, payments, tickets: created by functions only
-- ---------------------------------------------------------------------------------------------

create policy entries_select_owner_or_staff on public.entries for select to authenticated
  using (
    private.owns_entry(id)
    or private.has_event_role(
      private.event_of_category(category_id),
      array['approver', 'gate', 'host', 'judge', 'head_judge']
    )
  );

-- The organizer team sets seeds and the audition queue; nothing else on an entry changes this way.
create policy entries_update_team on public.entries for update to authenticated
  using (private.is_event_team(private.event_of_category(category_id)))
  with check (private.is_event_team(private.event_of_category(category_id)));

create policy payments_select_owner_or_approver on public.payments for select to authenticated
  using (
    private.owns_entry(entry_id)
    or private.has_event_role(private.event_of_entry(entry_id), array['approver'])
  );

create policy tickets_select_owner_or_gate on public.tickets for select to authenticated
  using (
    private.owns_entry(entry_id)
    or private.has_event_role(private.event_of_entry(entry_id), array['gate', 'approver', 'host'])
  );

-- ---------------------------------------------------------------------------------------------
-- tournament, judging, live
-- ---------------------------------------------------------------------------------------------

create policy stages_select_public on public.stages for select to anon, authenticated
  using (
    private.event_visible(private.event_of_category(category_id))
    or private.is_event_team(private.event_of_category(category_id))
  );

create policy stages_insert_team on public.stages for insert to authenticated
  with check (private.is_event_team(private.event_of_category(category_id)));

create policy stages_update_team on public.stages for update to authenticated
  using (private.is_event_team(private.event_of_category(category_id)))
  with check (private.is_event_team(private.event_of_category(category_id)));

create policy stages_delete_team on public.stages for delete to authenticated
  using (private.is_event_team(private.event_of_category(category_id)));

create policy battles_select_public on public.battles for select to anon, authenticated
  using (
    private.event_visible(private.event_of_stage(stage_id))
    or private.is_event_team(private.event_of_stage(stage_id))
  );

create policy live_state_select_public on public.live_state for select to anon, authenticated
  using (private.event_visible(event_id) or private.is_event_team(event_id));

-- A judge reads their own votes. Everyone else sees votes only after the reveal (BAT-3).
create policy votes_select_own_or_revealed on public.votes for select to anon, authenticated
  using (
    judge_id = (select auth.uid())
    or (
      private.votes_revealed(battle_id)
      and private.event_visible(private.event_of_battle(battle_id))
    )
  );

create policy scores_select_own_team_or_published on public.scores for select to anon, authenticated
  using (
    judge_id = (select auth.uid())
    or private.has_event_role(private.event_of_stage(stage_id), array['head_judge'])
    or (private.results_full(stage_id) and private.event_visible(private.event_of_stage(stage_id)))
  );

create policy audition_decisions_select_own_team_or_published on public.audition_decisions
  for select to anon, authenticated
  using (
    judge_id = (select auth.uid())
    or private.has_event_role(private.event_of_stage(stage_id), array['head_judge'])
    or (private.results_full(stage_id) and private.event_visible(private.event_of_stage(stage_id)))
  );

-- ---------------------------------------------------------------------------------------------
-- leads and audit
-- ---------------------------------------------------------------------------------------------

create policy leads_select_admin on public.leads for select to authenticated
  using (private.is_super_admin());

create policy leads_update_admin on public.leads for update to authenticated
  using (private.is_super_admin()) with check (private.is_super_admin());

create policy audit_log_select_admin_or_team on public.audit_log for select to authenticated
  using (private.is_super_admin() or (event_id is not null and private.is_event_team(event_id)));

-- ---------------------------------------------------------------------------------------------
-- Public views: the safe columns of private tables. They run with the view owner's rights on
-- purpose, and show only rows that are meant to be public.
-- ---------------------------------------------------------------------------------------------

create view public.public_organizers with (security_barrier = true) as
  select id, name, city
  from public.organizers
  where status = 'approved';

-- Names for brackets and results. Approved entries of visible events only; no user ids or payments.
create view public.public_entries with (security_barrier = true) as
  select
    e.id,
    e.category_id,
    e.status,
    coalesce(p.name, cr.name) as name,
    p.handle,
    cr.slug as crew_slug
  from public.entries e
  join public.categories c on c.id = e.category_id
  left join public.profiles p on p.id = e.user_id and not p.hidden
  left join public.crews cr on cr.id = e.crew_id
  where e.status in ('approved', 'no_show')
    and exists (
      select 1 from public.events ev
      where ev.id = c.event_id and ev.status <> 'draft' and not ev.hidden
    );

grant select on public.public_organizers, public.public_entries to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Event rules a policy cannot express: allowed status changes, and what publishing needs (EVT-1).
-- ---------------------------------------------------------------------------------------------

create function public.guard_event_update() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status = 'draft' and new.status in ('published', 'cancelled'))
      or (old.status = 'published' and new.status in ('live', 'cancelled'))
      or (old.status = 'live' and new.status in ('done', 'cancelled'))
    ) then
      raise exception 'This event cannot change from % to %.', old.status, new.status
        using errcode = 'check_violation';
    end if;

    if new.status = 'published' then
      if new.poster_url is null or new.starts_at is null or coalesce(new.venue, '') = '' then
        raise exception 'Add a poster, date and venue before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (select 1 from public.categories where event_id = new.id) then
        raise exception 'Add at least one category before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (
        select 1 from public.organizers where id = new.organizer_id and status = 'approved' and upi_id is not null
      ) then
        raise exception 'Your organizer account needs approval and a UPI ID before you can publish.'
          using errcode = 'check_violation';
      end if;
    end if;

    if new.status = 'cancelled' and coalesce(btrim(new.cancel_reason), '') = '' then
      raise exception 'Say why the event is cancelled.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_event_update before update on public.events
  for each row execute function public.guard_event_update();

-- ---------------------------------------------------------------------------------------------
-- Audit log: who changed what, written by trigger so it cannot be skipped.
-- ---------------------------------------------------------------------------------------------

create function public.write_audit_log() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  row_data jsonb := to_jsonb(coalesce(new, old));
  ev uuid;
begin
  ev := case tg_table_name
    when 'events' then (row_data ->> 'id')::uuid
    when 'event_staff' then (row_data ->> 'event_id')::uuid
    when 'categories' then (row_data ->> 'event_id')::uuid
    when 'entries' then private.event_of_category((row_data ->> 'category_id')::uuid)
    when 'payments' then private.event_of_entry((row_data ->> 'entry_id')::uuid)
    when 'tickets' then private.event_of_entry((row_data ->> 'entry_id')::uuid)
    else null
  end;

  insert into public.audit_log (actor_id, action, table_name, row_id, event_id, before, after)
  values (
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    (row_data ->> 'id')::uuid,
    ev,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

create trigger audit_organizers after insert or update or delete on public.organizers
  for each row execute function public.write_audit_log();
create trigger audit_user_roles after insert or update or delete on public.user_roles
  for each row execute function public.write_audit_log();
create trigger audit_events after insert or update or delete on public.events
  for each row execute function public.write_audit_log();
create trigger audit_event_staff after insert or update or delete on public.event_staff
  for each row execute function public.write_audit_log();
create trigger audit_categories after insert or update or delete on public.categories
  for each row execute function public.write_audit_log();
create trigger audit_entries after insert or update or delete on public.entries
  for each row execute function public.write_audit_log();
create trigger audit_payments after insert or update or delete on public.payments
  for each row execute function public.write_audit_log();
create trigger audit_tickets after insert or update or delete on public.tickets
  for each row execute function public.write_audit_log();

-- ---------------------------------------------------------------------------------------------
-- Storage: four buckets (docs/architecture.md section 8)
-- ---------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('payment-proofs', 'payment-proofs', false, 307200, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 204800, array['image/jpeg', 'image/png', 'image/webp']),
  ('banners', 'banners', true, 409600, array['image/jpeg', 'image/png', 'image/webp']),
  ('posters', 'posters', true, 409600, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Paths: payment-proofs/<entry id>/<file>, avatars/<user id>/<file>, banners/<user id>/<file>,
-- posters/<event id>/<file>. The first folder decides who may write.

create function private.proof_folder_entry(p_name text) returns uuid
language sql immutable set search_path = public
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

grant execute on function private.proof_folder_entry(text) to anon, authenticated;

create policy payment_proofs_insert_owner on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and private.proof_folder_entry(name) is not null
    and private.owns_entry(private.proof_folder_entry(name))
  );

create policy payment_proofs_select_owner_or_approver on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and private.proof_folder_entry(name) is not null
    and (
      private.owns_entry(private.proof_folder_entry(name))
      or private.has_event_role(private.event_of_entry(private.proof_folder_entry(name)), array['approver'])
    )
  );

create policy avatars_write_owner on storage.objects for all to authenticated
  using (bucket_id in ('avatars', 'banners') and split_part(name, '/', 1) = (select auth.uid())::text)
  with check (bucket_id in ('avatars', 'banners') and split_part(name, '/', 1) = (select auth.uid())::text);

create policy posters_write_team on storage.objects for all to authenticated
  using (
    bucket_id = 'posters'
    and private.proof_folder_entry(name) is not null
    and private.is_event_team(private.proof_folder_entry(name))
  )
  with check (
    bucket_id = 'posters'
    and private.proof_folder_entry(name) is not null
    and private.is_event_team(private.proof_folder_entry(name))
  );
