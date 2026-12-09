-- The gate list gets the entry number, so staff can find a ticket by the code printed under the QR
-- (for example BK-WC26-0042) when a QR will not scan (TIX-2, TIX-3). A function's result columns
-- cannot change in place, so it is dropped and made again with the same rules and permissions.

drop function public.gate_list(uuid);

create function public.gate_list(p_event uuid)
returns table (
  token_hash text,
  name text,
  category text,
  category_id uuid,
  checked_in_at timestamptz,
  entry_no integer
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.has_event_role(p_event, array['gate']) then
    raise exception 'You are not on the gate team for this event.' using errcode = '42501';
  end if;
  return query
  select t.token_hash, coalesce(p.name, cr.name), c.name, c.id, t.checked_in_at, e.entry_no
  from public.tickets t
  join public.entries e on e.id = t.entry_id
  join public.categories c on c.id = e.category_id
  left join public.profiles p on p.id = e.user_id
  left join public.crews cr on cr.id = e.crew_id
  where c.event_id = p_event and e.status = 'approved'
  order by e.entry_no;
end;
$$;

revoke execute on function public.gate_list(uuid) from public, anon;
grant execute on function public.gate_list(uuid) to authenticated;
