-- EVT-1, EVT-4: the judges an organizer lists on the event page, with their details. This is the
-- public line-up (name, role, achievement, about, photo, social handles). It is separate from
-- event_staff, which holds the invites and the emails and stays private to the event team.

create table public.event_judges (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  role_title text not null check (char_length(role_title) between 1 and 40),
  achievement text not null default '' check (char_length(achievement) <= 120),
  about text not null default '' check (char_length(about) <= 400),
  image_url text check (image_url is null or image_url ~ '^https?://'),
  -- instagram, youtube, facebook, x and website, each as typed handle or link; missing means none.
  socials jsonb not null default '{}' check (jsonb_typeof(socials) = 'object'),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index event_judges_event_id_idx on public.event_judges (event_id, position);

create trigger set_updated_at before update on public.event_judges
  for each row execute function public.set_updated_at();

-- An event page has room for a short line-up, not a crowd.
create function public.event_judges_limit() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (select count(*) from public.event_judges where event_id = new.event_id) >= 12 then
    raise exception 'An event can list at most 12 judges.' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.event_judges_limit() from public, anon, authenticated;

create trigger event_judges_limit before insert on public.event_judges
  for each row execute function public.event_judges_limit();

alter table public.event_judges enable row level security;

grant select on public.event_judges to anon, authenticated;
grant insert (event_id, name, role_title, achievement, about, image_url, socials, position)
  on public.event_judges to authenticated;
grant update (name, role_title, achievement, about, image_url, socials, position)
  on public.event_judges to authenticated;
grant delete on public.event_judges to authenticated;

create policy event_judges_select_public on public.event_judges for select to anon, authenticated
  using (private.event_visible(event_id) or private.is_event_team(event_id));

create policy event_judges_insert_team on public.event_judges for insert to authenticated
  with check (private.is_event_team(event_id));

create policy event_judges_update_team on public.event_judges for update to authenticated
  using (private.is_event_team(event_id)) with check (private.is_event_team(event_id));

create policy event_judges_delete_team on public.event_judges for delete to authenticated
  using (private.is_event_team(event_id));
