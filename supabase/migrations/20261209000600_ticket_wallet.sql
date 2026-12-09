-- The ticket wallet (TIX-1). The QR token is made on the server from the ticket id and a secret, so
-- the server first needs the ticket id, and must only get it for the entry's own dancer. Gate and
-- approver staff can read tickets, but they must not be able to make a dancer's QR again.

create function public.my_ticket(p_entry uuid) returns uuid
language plpgsql stable security definer set search_path = public
as $$
declare
  found_id uuid;
begin
  if (select auth.uid()) is null or not private.owns_entry(p_entry) then
    raise exception 'We could not find your ticket.' using errcode = 'P0002';
  end if;
  select t.id into found_id
  from public.tickets t join public.entries e on e.id = t.entry_id
  where t.entry_id = p_entry and e.status = 'approved';
  if found_id is null then
    raise exception 'Your ticket is not ready yet. It appears once your payment is approved.' using errcode = 'P0002';
  end if;
  return found_id;
end;
$$;

revoke execute on function public.my_ticket(uuid) from public, anon;
grant execute on function public.my_ticket(uuid) to authenticated;
