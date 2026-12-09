"use client";

// EVT-3, EVT-4, EVT-5 and JDG-6 setup on the database: seats, prices and close dates of a published
// event, cancel or delete, and the judges and staff of an event. Row-level security lets only the
// event's organizer team read or change any of this.
import { fail, fromDbError, ok, type ActionResult } from "@/lib/actions/result";
import type { Db } from "@/lib/supabase/client";
import { closesAtOf, holdsSeat, toStatus, type EventStatus } from "./event-builder-rows";

export type SetupCategory = {
  id: string;
  name: string;
  format: string;
  pricePaise: number;
  capacity: number;
  /** People holding a seat: pending, approved, no-show. */
  registered: number;
  closesAt: string;
};

export type EventSetupData = {
  id: string;
  title: string;
  startsAt: string | null;
  venue: string;
  city: string;
  status: EventStatus;
  categories: SetupCategory[];
  /** EVT-5: an event with no entries at all can be deleted; otherwise it is cancelled. */
  deletable: boolean;
};

export async function fetchSetup(db: Db, eventId: string): Promise<EventSetupData | null> {
  const event = await db
    .from("events")
    .select("id, title, starts_at, venue, city, status")
    .eq("id", eventId)
    .maybeSingle();
  if (event.error) throw event.error;
  if (!event.data) return null;
  const categories = await db
    .from("categories")
    .select("id, name, format, price_paise, capacity, closes_at")
    .eq("event_id", eventId)
    .order("position");
  if (categories.error) throw categories.error;
  const ids = (categories.data ?? []).map((c) => c.id);
  const entries = ids.length
    ? await db.from("entries").select("category_id, status").in("category_id", ids)
    : { data: [], error: null };
  if (entries.error) throw entries.error;
  const seats = new Map<string, number>();
  for (const e of entries.data ?? []) {
    if (holdsSeat(e.status)) seats.set(e.category_id, (seats.get(e.category_id) ?? 0) + 1);
  }
  return {
    id: event.data.id,
    title: event.data.title,
    startsAt: event.data.starts_at,
    venue: event.data.venue ?? "",
    city: event.data.city ?? "",
    status: toStatus(event.data.status),
    categories: (categories.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      format: c.format,
      pricePaise: c.price_paise,
      capacity: c.capacity,
      registered: seats.get(c.id) ?? 0,
      closesAt: c.closes_at,
    })),
    deletable: (entries.data ?? []).length === 0,
  };
}

export async function saveCategoryLimits(
  db: Db,
  categoryId: string,
  values: { pricePaise: number; capacity: number; closesOn: string; eventDate: string },
): Promise<ActionResult> {
  const { error } = await db
    .from("categories")
    .update({
      price_paise: values.pricePaise,
      capacity: values.capacity,
      closes_at: closesAtOf(values.closesOn, values.eventDate),
    })
    .eq("id", categoryId);
  return error ? fromDbError(error) : ok(null);
}

export async function cancelEvent(db: Db, eventId: string, reason: string): Promise<ActionResult> {
  const { error } = await db
    .from("events")
    .update({ status: "cancelled", cancel_reason: reason })
    .eq("id", eventId);
  if (!error) return ok(null);
  return error.code === "23514" && !/violates/i.test(error.message)
    ? fail(error.message)
    : fromDbError(error);
}

export async function deleteEvent(db: Db, eventId: string): Promise<ActionResult> {
  // The poster file does not go with the row, so it is removed first. A failure here is harmless.
  await db.storage.from("posters").remove([`${eventId}/poster.jpg`]);
  const { data, error } = await db.from("events").delete().eq("id", eventId).select("id");
  if (error) return fromDbError(error);
  // Row-level security removes nothing, with no error, once someone has registered.
  return data.length
    ? ok(null)
    : fail("Someone has registered, so this event cannot be deleted. Cancel it instead.");
}

// ---- Judges and staff -------------------------------------------------------------------------

export type StaffRole = "judge" | "head_judge" | "approver" | "gate" | "host";
const staffRoles: readonly string[] = ["judge", "head_judge", "approver", "gate", "host"];

export type StaffMember = {
  id: string;
  name: string;
  /** Shown to the organizer only; a person who joined with the event code has none. */
  email: string;
  role: StaffRole;
  status: "invited" | "active";
};

export type StaffData = { members: StaffMember[]; code: string };

export async function fetchStaff(db: Db, eventId: string): Promise<StaffData> {
  const [staff, code] = await Promise.all([
    db
      .from("event_staff")
      .select("id, user_id, invited_email, role, status, created_at")
      .eq("event_id", eventId)
      .order("created_at"),
    db.from("event_codes").select("join_code").eq("event_id", eventId).maybeSingle(),
  ]);
  if (staff.error) throw staff.error;
  if (code.error) throw code.error;
  const rows = (staff.data ?? []).filter((s) => staffRoles.includes(s.role));
  const userIds = rows.flatMap((s) => (s.user_id ? [s.user_id] : []));
  const people = userIds.length
    ? await db.from("profiles").select("id, name").in("id", userIds)
    : { data: [], error: null };
  if (people.error) throw people.error;
  const names = new Map((people.data ?? []).map((p) => [p.id, p.name]));
  return {
    code: code.data?.join_code ?? "",
    members: rows.map((s) => ({
      id: s.id,
      name: (s.user_id ? names.get(s.user_id) : null) ?? s.invited_email ?? "Staff",
      email: s.invited_email ?? "",
      role: s.role as StaffRole,
      status: s.status === "active" ? "active" : "invited",
    })),
  };
}

export async function inviteStaff(
  db: Db,
  eventId: string,
  email: string,
  role: StaffRole,
): Promise<ActionResult> {
  const { error } = await db
    .from("event_staff")
    .insert({ event_id: eventId, invited_email: email.trim().toLowerCase(), role });
  if (!error) return ok(null);
  return error.code === "23505" ? fail("This person is already on the list.") : fromDbError(error);
}

export async function removeStaff(db: Db, id: string): Promise<ActionResult> {
  const { error } = await db.from("event_staff").delete().eq("id", id);
  return error ? fromDbError(error) : ok(null);
}

export async function newEventCode(db: Db, eventId: string): Promise<ActionResult<string>> {
  const { data, error } = await db.rpc("set_event_code", { p_event: eventId });
  return error ? fromDbError(error) : ok(data);
}
