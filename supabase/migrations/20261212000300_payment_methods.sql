-- EVT-1, PAY-1: an organizer takes payment by UPI ID, by bank transfer, or both. Dancers see whichever
-- is set on the pay screen (payment_details already returns both).
--
--  * upi_id may now be empty, as long as a bank account is set.
--  * A bank account needs a holder name, an account number (9 to 18 digits) and an IFSC code.
--  * An event cannot be published until the organizer has one of the two.

alter table public.organizers alter column upi_id drop not null;

alter table public.organizers
  add constraint organizers_bank_valid check (
    bank is null or (
      btrim(coalesce(bank ->> 'account_name', '')) <> ''
      and (bank ->> 'account_number') ~ '^[0-9]{9,18}$'
      and (bank ->> 'ifsc') ~ '^[A-Z]{4}0[A-Z0-9]{6}$'
    )
  ),
  add constraint organizers_payment_method check (upi_id is not null or bank is not null);

create or replace function public.guard_event_update() returns trigger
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
      if new.venue_lat is null or new.venue_lng is null then
        raise exception 'Pick the venue on the map before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (select 1 from public.categories where event_id = new.id) then
        raise exception 'Add at least one category before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (
        select 1 from public.organizers
        where id = new.organizer_id and status = 'approved' and (upi_id is not null or bank is not null)
      ) then
        raise exception 'Your organizer account needs approval and a payment method (UPI ID or bank account) before you can publish.'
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
