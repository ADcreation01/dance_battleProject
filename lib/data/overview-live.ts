"use client";

// The organizer's overview (PAY-3) and registrations table from the database. The organizer team
// can read every entry, payment and ticket of its own event; nobody else can.
import type { Db } from "@/lib/supabase/client";
import {
  summarize,
  toRegistrationLines,
  type Figures,
  type RegistrationLine,
} from "./overview-rows";

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** The server returns at most 1000 rows a request, so a big event is read in pages. */
async function allRows<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data ?? []).length < size) return rows;
  }
}

export type OverviewData = {
  title: string;
  startsAt: string | null;
  venue: string;
  status: string;
  figures: Figures;
};

export async function fetchOverview(db: Db, eventId: string): Promise<OverviewData | null> {
  const event = await db
    .from("events")
    .select("title, starts_at, venue, status")
    .eq("id", eventId)
    .maybeSingle();
  if (event.error) throw event.error;
  if (!event.data) return null;
  const categories = await db
    .from("categories")
    .select("id, name, capacity")
    .eq("event_id", eventId)
    .order("position");
  if (categories.error) throw categories.error;

  const [entries, payments, tickets] = await Promise.all([
    allRows((from, to) =>
      db
        .from("entries")
        .select("id, category_id, status, categories!inner(event_id)")
        .eq("categories.event_id", eventId)
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      db
        .from("payments")
        .select("id, status, amount_paise, entries!inner(category_id, categories!inner(event_id))")
        .eq("entries.categories.event_id", eventId)
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      db
        .from("tickets")
        .select("id, checked_in_at, entries!inner(category_id, categories!inner(event_id))")
        .eq("entries.categories.event_id", eventId)
        .order("id")
        .range(from, to),
    ),
  ]);

  return {
    title: event.data.title,
    startsAt: event.data.starts_at,
    venue: event.data.venue ?? "",
    status: event.data.status,
    figures: summarize(
      categories.data ?? [],
      entries,
      payments.map((p) => ({
        category_id: p.entries.category_id,
        status: p.status,
        amount_paise: p.amount_paise,
      })),
      tickets.map((t) => ({
        category_id: t.entries.category_id,
        checked_in: t.checked_in_at !== null,
      })),
    ),
  };
}

export type RegistrationsData = {
  categories: { id: string; name: string }[];
  lines: RegistrationLine[];
};

export async function fetchRegistrations(db: Db, eventId: string): Promise<RegistrationsData> {
  const categories = await db
    .from("categories")
    .select("id, name")
    .eq("event_id", eventId)
    .order("position");
  if (categories.error) throw categories.error;

  const [entries, payments, tickets] = await Promise.all([
    allRows((from, to) =>
      db
        .from("entries")
        .select("id, entry_no, category_id, status, user_id, crew_id, categories!inner(event_id)")
        .eq("categories.event_id", eventId)
        .order("entry_no")
        .range(from, to),
    ),
    allRows((from, to) =>
      db
        .from("payments")
        .select("id, entry_id, utr, created_at, entries!inner(categories!inner(event_id))")
        .eq("entries.categories.event_id", eventId)
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      db
        .from("tickets")
        .select("id, entry_id, checked_in_at, entries!inner(categories!inner(event_id))")
        .eq("entries.categories.event_id", eventId)
        .order("id")
        .range(from, to),
    ),
  ]);

  const userIds = [...new Set(entries.flatMap((e) => (e.user_id ? [e.user_id] : [])))];
  const crewIds = [...new Set(entries.flatMap((e) => (e.crew_id ? [e.crew_id] : [])))];
  // Names are read in slices so the request address stays short for a big event.
  const slices = <T>(ids: T[]) =>
    Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) =>
      ids.slice(i * 100, i * 100 + 100),
    );
  const [people, crews] = await Promise.all([
    Promise.all(slices(userIds).map((ids) => db.from("profiles").select("id, name").in("id", ids))),
    Promise.all(slices(crewIds).map((ids) => db.from("crews").select("id, name").in("id", ids))),
  ]);
  const toMap = (lists: { data: { id: string; name: string }[] | null; error: unknown }[]) => {
    const map: Record<string, string> = {};
    for (const list of lists) {
      if (list.error) throw list.error;
      for (const x of list.data ?? []) map[x.id] = x.name;
    }
    return map;
  };

  return {
    categories: categories.data ?? [],
    lines: toRegistrationLines(
      entries,
      Object.fromEntries((categories.data ?? []).map((c) => [c.id, c.name])),
      { people: toMap(people), crews: toMap(crews) },
      payments,
      new Set(tickets.filter((t) => t.checked_in_at).map((t) => t.entry_id)),
    ),
  };
}
