// EVT-1 to EVT-3: the wizard's draft written to database rows and read back. Pure functions, so the
// mapping is tested without a database.
import { formatLabels, type Format } from "@/lib/mock/data";
import {
  emptyAudience,
  emptyBank,
  istToUtc,
  newCategory,
  priceToPaise,
  type AudienceDraft,
  type BankDraft,
  type CategoryDraft,
  type EventDraft,
} from "@/lib/events/draft";
import { templates, type JudgingMethod } from "@/lib/events/templates";

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const IST_MS = 5.5 * 3600_000;
/** "YYYY-MM-DD" of an instant, as a calendar day in IST. */
export const istDay = (iso: string) =>
  new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(0, 10);
/** "HH:MM" of an instant in IST. */
export const istClock = (iso: string) =>
  new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(11, 16);

/** The `judging` column of a category. Criteria carry a weight and a top score, as the SQL reads them. */
export function judgingOf(c: CategoryDraft) {
  return {
    method: c.method,
    rounds: c.rounds,
    judges: c.judges,
    criteria: c.criteria.map((name) => ({ name, weight: 1, max: 10 })),
    ...(c.method === "score" ? { drop_high_low: true } : {}),
    ...(c.judgingNote.trim() ? { description: c.judgingNote.trim() } : {}),
    ...(c.prizes.some((p) => p.trim()) ? { prizes: c.prizes.map((p) => p.trim()) } : {}),
  };
}

/** Registration closes at the end of the close day, IST. Falls back to the event day when blank. */
export const closesAtOf = (closesOn: string, eventDate: string) =>
  istToUtc(closesOn || eventDate || "2099-12-31", "23:59");

export function categoryRow(c: CategoryDraft, eventId: string, eventDate: string, index: number) {
  return {
    event_id: eventId,
    name: c.name.trim(),
    format: c.format,
    entry_size: c.entrySize,
    price_paise: priceToPaise(c.priceRupees),
    capacity: c.capacity,
    age_min: c.ageMin,
    age_max: c.ageMax,
    closes_at: closesAtOf(c.closesOn, eventDate),
    judging: judgingOf(c),
    position: index,
  };
}

/** The audience ticket as a category: format 'audience', one person per ticket, on sale until the event day ends. */
export function audienceRow(a: AudienceDraft, eventId: string, eventDate: string, index: number) {
  return {
    event_id: eventId,
    name: formatLabels.audience,
    format: "audience" as const,
    entry_size: 1,
    price_paise: priceToPaise(a.priceRupees),
    capacity: a.seats,
    age_min: null,
    age_max: null,
    closes_at: closesAtOf(eventDate, eventDate),
    judging: { method: "none" as const, rounds: 0, judges: 0, criteria: [] },
    position: index,
  };
}

export function eventFields(draft: EventDraft) {
  return {
    title: draft.title.trim(),
    venue: draft.venue.trim() || null,
    venue_lat: draft.venueLat,
    venue_lng: draft.venueLng,
    city: draft.city.trim() || null,
    about: draft.about.trim() || null,
    starts_at: draft.date ? istToUtc(draft.date, draft.time || "11:00") : null,
  };
}

/** A web address piece from a title: "Winter Clash 2026" becomes "winter-clash-2026". */
export function eventSlug(title: string, suffix = ""): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return (base.length >= 3 ? base : "event") + suffix;
}

export type EventRow = {
  id: string;
  title: string;
  poster_url: string | null;
  venue: string | null;
  venue_lat: number | null;
  venue_lng: number | null;
  city: string | null;
  about: string | null;
  starts_at: string | null;
};
export type CategoryRow = {
  id: string;
  name: string;
  format: string;
  entry_size: number;
  price_paise: number;
  capacity: number;
  age_min: number | null;
  age_max: number | null;
  closes_at: string;
  judging: unknown;
};

const isFormat = (value: string): value is Format => value in formatLabels;
/** Three prize texts for 1st to 3rd place, whatever was saved. */
const prizesOf = (value: unknown): string[] =>
  [0, 1, 2].map((i) => (Array.isArray(value) && typeof value[i] === "string" ? value[i] : ""));

const isMethod = (value: unknown): value is JudgingMethod =>
  value === "vote" || value === "score" || value === "decision" || value === "none";

/** A saved draft event back into what the wizard edits. */
export function draftFromRows(
  event: EventRow,
  categories: readonly CategoryRow[],
  judgeEmails: readonly string[],
  upiId: string,
  bank: BankDraft = emptyBank(),
): EventDraft {
  const audienceRowFound = categories.find((row) => row.format === "audience");
  return {
    eventId: event.id,
    title: event.title,
    date: event.starts_at ? istDay(event.starts_at) : "",
    time: event.starts_at ? istClock(event.starts_at) : "11:00",
    venue: event.venue ?? "",
    venueLat: event.venue_lat,
    venueLng: event.venue_lng,
    city: event.city ?? "",
    about: event.about ?? "",
    poster: event.poster_url ? "Poster uploaded" : "",
    audience: audienceRowFound
      ? {
          on: true,
          priceRupees: audienceRowFound.price_paise / 100,
          seats: audienceRowFound.capacity,
        }
      : emptyAudience(),
    categories: categories.flatMap((row): CategoryDraft[] => {
      // The audience ticket has its own place in the wizard, not in the list of dancer categories.
      if (!isFormat(row.format) || row.format === "audience") return [];
      const base = newCategory(row.format, row.id);
      const judging = object(row.judging);
      const criteria = Array.isArray(judging.criteria)
        ? judging.criteria.flatMap((item) => {
            const name = object(item).name;
            return typeof name === "string" ? [name] : [];
          })
        : base.criteria;
      return [
        {
          ...base,
          name: row.name,
          entrySize: row.entry_size,
          rounds: typeof judging.rounds === "number" ? judging.rounds : base.rounds,
          judges: typeof judging.judges === "number" ? judging.judges : base.judges,
          method: isMethod(judging.method) ? judging.method : base.method,
          criteria,
          judgingNote: typeof judging.description === "string" ? judging.description : "",
          prizes: prizesOf(judging.prizes),
          priceRupees: row.price_paise / 100,
          capacity: row.capacity,
          ageMin: row.age_min,
          ageMax: row.age_max,
          closesOn: istDay(row.closes_at),
        },
      ];
    }),
    judgeEmails: [...judgeEmails],
    upiId,
    bank,
    step: 1,
  };
}

/** What each template would give, for tests and the format step to compare against. */
export const templateOf = (format: Format) => templates[format];

export type EventStatus = "draft" | "published" | "live" | "done" | "cancelled";
export const statusLabels: Record<
  EventStatus,
  { label: string; tone: "gold" | "neutral" | "success" | "danger" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  published: { label: "Upcoming", tone: "gold" },
  live: { label: "Live now", tone: "success" },
  done: { label: "Finished", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "danger" },
};
export const toStatus = (value: string): EventStatus =>
  value in statusLabels ? (value as EventStatus) : "draft";

/** Entries that hold a seat. Cancelled and rejected ones gave theirs back. */
export const holdsSeat = (status: string) => status !== "cancelled" && status !== "rejected";
