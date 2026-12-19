// Events and categories as the screens use them (MockEvent and MockCategory), built from what the
// database returns. The database has no schedule, judge line-up, styles or poster art yet, so those
// stay empty in the live app and the screens hide them: the PRD does not say where they come from.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventStatus, MockCategory, MockEvent } from "@/lib/mock/data";
import { formatLabels } from "@/lib/mock/data";
import { groupByStyle } from "@/lib/events/styles";
import { templates, type JudgingMethod } from "@/lib/events/templates";
import type { Database } from "@/lib/supabase/types";

export type EventRow = {
  id: string;
  organizer_id: string;
  title: string;
  slug: string;
  venue: string | null;
  venue_lat?: number | null;
  venue_lng?: number | null;
  city: string | null;
  starts_at: string | null;
  ends_at: string | null;
  tickets_open_at?: string | null;
  tickets_close_at?: string | null;
  status: string;
};

export type CategoryRow = {
  id: string;
  event_id: string;
  name: string;
  style?: string | null;
  format: string;
  entry_size: number;
  price_paise: number;
  capacity: number;
  closes_at: string;
  judging?: unknown;
};

export type JudgePublicRow = {
  event_id: string;
  name: string;
  role_title: string;
  achievement: string;
  about: string;
  image_url: string | null;
  socials: unknown;
};

export type Catalogue = { events: MockEvent[]; categories: MockCategory[] };

/** "Winter Clash 2026" stays whole; the short name only drops a trailing year. */
export const shortName = (title: string) => title.replace(/\s+20\d\d$/, "");

function eventStatus(row: EventRow, now: number): MockEvent["status"] {
  if (row.status === "live") return "live";
  if (row.status === "done") return "past";
  // The organizer starts and ends the event in the app. Until then a published event still shows as
  // live from its start time until its end time, and past after that (six hours when no end is set).
  const start = Date.parse(row.starts_at ?? "");
  const end = row.ends_at ? Date.parse(row.ends_at) : start + 6 * 3600_000;
  if (Number.isFinite(end) && end < now) return "past";
  if (Number.isFinite(start) && start <= now) return "live";
  return "upcoming";
}

const isMethod = (value: unknown): value is JudgingMethod =>
  value === "vote" || value === "score" || value === "decision" || value === "none";

/** The public part of a category's `judging` column: method, rounds, judges, criteria and the organizer's note. */
export function judgingFromRow(
  value: unknown,
  format: MockCategory["format"] = "1v1",
): NonNullable<MockCategory["judging"]> {
  // Rows saved without judging settings (older or seeded events) follow their format's template.
  const t = templates[format];
  const j =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const names = Array.isArray(j.criteria)
    ? j.criteria.flatMap((c) => {
        const name = c && typeof c === "object" ? (c as Record<string, unknown>).name : null;
        return typeof name === "string" ? [name] : [];
      })
    : [];
  return {
    method: isMethod(j.method) ? j.method : t.method,
    rounds: typeof j.rounds === "number" ? j.rounds : t.rounds,
    judges: typeof j.judges === "number" ? j.judges : t.judges,
    criteria: Array.isArray(j.criteria) ? names : [...t.criteria],
    note: typeof j.description === "string" ? j.description : "",
    prizes: Array.isArray(j.prizes)
      ? j.prizes.filter((p): p is string => typeof p === "string")
      : [],
  };
}

const SOCIALS = ["instagram", "youtube", "facebook", "x", "website"] as const;

/** The social handles of a judge, whatever was saved. */
export function socialsFromRow(
  value: unknown,
): NonNullable<MockEvent["judges"][number]["socials"]> {
  const saved =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const out: Record<string, string> = {};
  for (const kind of SOCIALS) {
    const v = saved[kind];
    if (typeof v === "string" && v.trim()) out[kind] = v.trim();
  }
  return out;
}

/** The dance styles of an event, from its categories, in the order they were added. */
const stylesOf = (rows: readonly { style?: string | null }[]) =>
  groupByStyle(rows)
    .map((g) => g.style)
    .filter(Boolean);

const earlier = (a: string, b: string | null) => (b && Date.parse(b) < Date.parse(a) ? b : a);

export function toCatalogue(input: {
  events: readonly EventRow[];
  categories: readonly CategoryRow[];
  organizers: readonly { id: string; name: string }[];
  /** Seats held per category (audience tickets and pending payments included), from category_seats_taken. */
  taken: Readonly<Record<string, number>>;
  /** The judge line-ups organizers listed, in order. */
  judges?: readonly JudgePublicRow[];
  now?: number;
}): Catalogue {
  const now = input.now ?? Date.now();
  const names = new Map(input.organizers.map((o) => [o.id, o.name]));
  const events: MockEvent[] = input.events
    .filter((row) => row.status !== "draft" && row.status !== "cancelled")
    .map((row, index) => ({
      id: row.id,
      slug: row.slug,
      name: row.title,
      shortName: shortName(row.title),
      status: eventStatus(row, now),
      startsAt: row.starts_at ?? row.ends_at ?? new Date(now).toISOString(),
      endsAt: row.ends_at ?? row.starts_at ?? new Date(now).toISOString(),
      ...(row.tickets_open_at ? { ticketsOpenAt: row.tickets_open_at } : {}),
      ...(row.tickets_close_at ? { ticketsCloseAt: row.tickets_close_at } : {}),
      city: row.city ?? "",
      venue: row.venue ?? "",
      ...(row.venue_lat != null && row.venue_lng != null
        ? { lat: row.venue_lat, lng: row.venue_lng }
        : {}),
      organizer: {
        name: names.get(row.organizer_id) ?? "Organizer",
        verified: names.has(row.organizer_id),
      },
      styles: stylesOf(input.categories.filter((c) => c.event_id === row.id)),
      art: index % 2 === 0 ? "primary" : "secondary",
      judges: (input.judges ?? [])
        .filter((j) => j.event_id === row.id)
        .map((j) => ({
          name: j.name,
          specialty: j.role_title,
          ...(j.achievement ? { achievement: j.achievement } : {}),
          ...(j.about ? { about: j.about } : {}),
          ...(j.image_url ? { imageUrl: j.image_url } : {}),
          socials: socialsFromRow(j.socials),
        })),
      schedule: [],
    }));
  const known = new Set(events.map((e) => e.id));
  const windowClose = new Map(input.events.map((e) => [e.id, e.tickets_close_at ?? null]));
  const categories: MockCategory[] = input.categories
    .filter((row) => known.has(row.event_id))
    .map((row) => {
      const format = (row.format in formatLabels ? row.format : "1v1") as MockCategory["format"];
      return {
        id: row.id,
        eventId: row.event_id,
        name: row.name,
        ...(row.style ? { style: row.style } : {}),
        format,
        about:
          format === "audience"
            ? "For people who come to watch. One ticket per person."
            : formatLabels[format],
        pricePaise: row.price_paise,
        ...(row.entry_size > 1 ? { perCrew: true, teamSize: row.entry_size } : {}),
        capacity: row.capacity,
        seatsLeft: Math.max(0, row.capacity - (input.taken[row.id] ?? 0)),
        // A category closes at its own time or when the event's ticket window closes, whichever is first.
        closesAt: earlier(row.closes_at, windowClose.get(row.event_id) ?? null),
        ...(row.judging !== undefined ? { judging: judgingFromRow(row.judging, format) } : {}),
      };
    });
  return { events, categories };
}

/** Reads the public rows. Works with the browser client, a logged-in server client or the anonymous one. */
export async function fetchCatalogue(db: SupabaseClient<Database>): Promise<Catalogue | null> {
  const [events, categories, organizers, entries, judges] = await Promise.all([
    db
      .from("events")
      .select(
        "id, organizer_id, title, slug, venue, venue_lat, venue_lng, city, starts_at, ends_at, tickets_open_at, tickets_close_at, status",
      ),
    db
      .from("categories")
      .select(
        "id, event_id, name, style, format, entry_size, price_paise, capacity, closes_at, judging",
      )
      .order("position"),
    db.from("public_organizers").select("id, name"),
    // Seats held per category, as numbers only. It counts audience tickets and pending payments too,
    // the same way registering checks capacity (public_entries leaves audience buyers out on purpose).
    db.rpc("category_seats_taken"),
    db
      .from("event_judges")
      .select("event_id, name, role_title, achievement, about, image_url, socials")
      .order("position"),
  ]);
  if (events.error || categories.error || organizers.error || entries.error) return null;
  const taken: Record<string, number> = {};
  for (const row of entries.data) {
    taken[row.category_id] = row.taken;
  }
  return toCatalogue({
    events: events.data,
    categories: categories.data,
    organizers: organizers.data.flatMap((o) =>
      o.id && o.name ? [{ id: o.id, name: o.name }] : [],
    ),
    taken,
    // The line-up is extra: if it cannot be read (for example the table is not there yet), the
    // events and categories still show, just without judge cards.
    judges: judges.error ? [] : judges.data,
  });
}

/** Upcoming and live soonest first, past newest first. */
export function eventsByStatus(events: readonly MockEvent[], status: EventStatus) {
  return events
    .filter((e) => e.status === status)
    .sort((a, b) =>
      status === "past"
        ? b.startsAt.localeCompare(a.startsAt)
        : a.startsAt.localeCompare(b.startsAt),
    );
}

export function lowestPrice(categories: readonly MockCategory[], eventId: string) {
  // The "from" price is what a dancer pays, so audience tickets are left out.
  const prices = categories
    .filter((c) => c.eventId === eventId && c.format !== "audience")
    .map((c) => c.pricePaise);
  return prices.length ? Math.min(...prices) : null;
}
