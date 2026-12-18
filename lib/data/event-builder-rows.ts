// EVT-1 to EVT-3: the wizard's draft written to database rows and read back. Pure functions, so the
// mapping is tested without a database.
import { formatLabels, type Format } from "@/lib/mock/data";
import {
  emptyAudience,
  emptyBank,
  istLocalToUtc,
  newCategory,
  priceToPaise,
  type AudienceDraft,
  type BankDraft,
  type CategoryDraft,
  type EventDraft,
} from "@/lib/events/draft";
import {
  cleanSocial,
  emptySocials,
  SOCIAL_KINDS,
  type JudgeDraft,
} from "@/lib/events/judge-profile";
import { cleanStyle } from "@/lib/events/styles";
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
/** "YYYY-MM-DDTHH:MM" of an instant in IST: what a date-and-time field holds. Empty for no instant. */
export const istLocal = (iso: string | null | undefined) =>
  iso ? `${istDay(iso)}T${istClock(iso)}` : "";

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

/**
 * When a category stops selling: the ticket window's closing time. The column cannot be empty, so
 * a draft with no closing time yet gets a date far away. Publishing needs a real one.
 */
export const closesAtOf = (draft: Pick<EventDraft, "salesCloseAt" | "endsAt">) =>
  istLocalToUtc(draft.salesCloseAt || draft.endsAt || "2099-12-31T23:59");

export function categoryRow(c: CategoryDraft, eventId: string, closesAt: string, index: number) {
  return {
    event_id: eventId,
    name: c.name.trim(),
    style: cleanStyle(c.style) || null,
    format: c.format,
    entry_size: c.entrySize,
    price_paise: priceToPaise(c.priceRupees),
    capacity: c.capacity,
    age_min: c.ageMin,
    age_max: c.ageMax,
    closes_at: closesAt,
    judging: judgingOf(c),
    position: index,
  };
}

/** The audience ticket as a category: format 'audience', one person per ticket, on sale for the whole ticket window. */
export function audienceRow(a: AudienceDraft, eventId: string, closesAt: string, index: number) {
  return {
    event_id: eventId,
    name: formatLabels.audience,
    style: null,
    format: "audience" as const,
    entry_size: 1,
    price_paise: priceToPaise(a.priceRupees),
    capacity: a.seats,
    age_min: null,
    age_max: null,
    closes_at: closesAt,
    judging: { method: "none" as const, rounds: 0, judges: 0, criteria: [] },
    position: index,
  };
}

/** One judge of the line-up as an `event_judges` row. `imageUrl` is the saved picture address, or null. */
export function judgeRow(j: JudgeDraft, eventId: string, imageUrl: string | null, index: number) {
  const socials: Record<string, string> = {};
  for (const kind of SOCIAL_KINDS) {
    const value = cleanSocial(kind, j.socials[kind]);
    if (value) socials[kind] = value;
  }
  return {
    event_id: eventId,
    name: j.name.trim(),
    role_title: j.role.trim(),
    achievement: j.achievement.trim(),
    about: j.about.trim(),
    image_url: imageUrl,
    socials,
    position: index,
  };
}

export type JudgeRowIn = {
  id: string;
  name: string;
  role_title: string;
  achievement: string;
  about: string;
  image_url: string | null;
  socials: unknown;
};

/** Saved judge rows back into what the wizard edits. */
export function judgesFromRows(rows: readonly JudgeRowIn[]): JudgeDraft[] {
  return rows.map((row) => {
    const saved = object(row.socials);
    const socials = emptySocials();
    for (const kind of SOCIAL_KINDS) {
      const value = saved[kind];
      if (typeof value === "string") socials[kind] = value;
    }
    return {
      id: row.id,
      name: row.name,
      role: row.role_title,
      achievement: row.achievement,
      about: row.about,
      photo: row.image_url ?? "",
      socials,
    };
  });
}

export function eventFields(draft: EventDraft) {
  return {
    title: draft.title.trim(),
    venue: draft.venue.trim() || null,
    venue_lat: draft.venueLat,
    venue_lng: draft.venueLng,
    city: draft.city.trim() || null,
    about: draft.about.trim() || null,
    starts_at: draft.date ? istLocalToUtc(`${draft.date}T${draft.time || "11:00"}`) : null,
    ends_at: draft.endsAt ? istLocalToUtc(draft.endsAt) : null,
    tickets_open_at: draft.salesOpenAt ? istLocalToUtc(draft.salesOpenAt) : null,
    tickets_close_at: draft.salesCloseAt ? istLocalToUtc(draft.salesCloseAt) : null,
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
  ends_at?: string | null;
  tickets_open_at?: string | null;
  tickets_close_at?: string | null;
};
export type CategoryRow = {
  id: string;
  name: string;
  style?: string | null;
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
  judges: readonly JudgeRowIn[] = [],
): EventDraft {
  const audienceRowFound = categories.find((row) => row.format === "audience");
  return {
    eventId: event.id,
    title: event.title,
    date: event.starts_at ? istDay(event.starts_at) : "",
    time: event.starts_at ? istClock(event.starts_at) : "11:00",
    endsAt: istLocal(event.ends_at),
    salesOpenAt: istLocal(event.tickets_open_at),
    salesCloseAt: istLocal(event.tickets_close_at),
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
      const base = newCategory(row.format, row.id, row.style ?? "");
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
        },
      ];
    }),
    judges: judgesFromRows(judges),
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
