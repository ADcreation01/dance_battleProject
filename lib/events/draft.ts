// EVT-1, EVT-3, EVT-5: the event an organizer is building, what it needs before it can go live,
// and the rules for closing registration and for deleting or cancelling.
import { formatLabels, type Format } from "@/lib/mock/data";
import { templates, type JudgingMethod } from "./templates";

export type CategoryDraft = {
  id: string;
  name: string;
  format: Format;
  entrySize: number;
  rounds: number;
  judges: number;
  method: JudgingMethod;
  criteria: string[];
  /** Whole rupees as typed. Stored as paise when saved (see priceToPaise). */
  priceRupees: number;
  capacity: number;
  ageMin: number | null;
  ageMax: number | null;
  /** "YYYY-MM-DD", IST. Empty until chosen. */
  closesOn: string;
};

export type EventDraft = {
  /** The draft's row in the events table once it has been saved. Empty in the preview. */
  eventId: string;
  title: string;
  /** "YYYY-MM-DD" and "HH:MM", both IST. */
  date: string;
  time: string;
  venue: string;
  /** The venue pin on the map (EVT-1). Null until picked. */
  venueLat: number | null;
  venueLng: number | null;
  city: string;
  about: string;
  /** Name of the chosen poster image. The file itself is uploaded in step 4. */
  poster: string;
  categories: CategoryDraft[];
  judgeEmails: string[];
  upiId: string;
  step: number;
};

export const emptyDraft = (): EventDraft => ({
  eventId: "",
  title: "",
  date: "",
  time: "11:00",
  venue: "",
  venueLat: null,
  venueLng: null,
  city: "",
  about: "",
  poster: "",
  categories: [],
  judgeEmails: [],
  upiId: "",
  step: 1,
});

/** A new category with everything from its format template filled in. */
export function newCategory(format: Format, id: string): CategoryDraft {
  const t = templates[format];
  return {
    id,
    name: formatLabels[format],
    format,
    entrySize: t.entrySize,
    rounds: t.rounds,
    judges: t.judges,
    method: t.method,
    criteria: [...t.criteria],
    priceRupees: 0,
    capacity: format === "workshop" ? 30 : 32,
    ageMin: null,
    ageMax: null,
    closesOn: "",
  };
}

/** Changing the format re-applies the template, but keeps the name, price and limits typed. */
export function changeFormat(category: CategoryDraft, format: Format): CategoryDraft {
  const fresh = newCategory(format, category.id);
  const nameWasDefault = category.name === formatLabels[category.format];
  return {
    ...fresh,
    name: nameWasDefault ? fresh.name : category.name,
    priceRupees: category.priceRupees,
    capacity: category.capacity,
    ageMin: category.ageMin,
    ageMax: category.ageMax,
    closesOn: category.closesOn,
  };
}

export const priceToPaise = (rupees: number) => Math.round(rupees * 100);

/** IST wall-clock time to an ISO string in UTC. IST is UTC+5:30 all year. */
export function istToUtc(date: string, time: string): string {
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

/** "name@bank": letters, digits, dot, dash or underscore, then @ and the bank handle. */
export const isUpiId = (value: string) => /^[\w.-]{2,}@[a-z]{2,}$/i.test(value.trim());

/** What is missing before the event can be published. Empty means it can go live. */
export function publishIssues(draft: EventDraft): string[] {
  const issues: string[] = [];
  if (!draft.title.trim()) issues.push("Add an event name.");
  if (!draft.poster) issues.push("Add a poster.");
  if (!draft.date) issues.push("Choose the event date.");
  if (!draft.venue.trim()) issues.push("Add the venue.");
  if (draft.venueLat === null || draft.venueLng === null) issues.push("Pick the venue on the map.");
  if (draft.categories.length === 0) issues.push("Add at least one category.");
  if (!draft.upiId.trim()) issues.push("Add a payment method: your UPI ID.");
  else if (!isUpiId(draft.upiId)) issues.push("Enter a valid UPI ID, like name@bank.");
  for (const c of draft.categories) {
    if (!c.closesOn) issues.push(`Set the registration close date for ${c.name}.`);
    else if (draft.date && c.closesOn > draft.date) {
      issues.push(`${c.name} closes after the event. Pick an earlier date.`);
    }
  }
  return issues;
}

/** EVT-3: registration closes at the close date (end of that day, IST) or when the seats are gone. */
export function registrationOpen(
  category: Pick<CategoryDraft, "closesOn" | "capacity">,
  registered: number,
  now: Date,
): boolean {
  if (registered >= category.capacity) return false;
  if (!category.closesOn) return true;
  return now.getTime() < new Date(`${category.closesOn}T23:59:59.999+05:30`).getTime();
}

/** EVT-5: an event can be deleted only before its first registration; after that it is cancelled. */
export const canDeleteEvent = (registrations: number) => registrations === 0;

/** A 6-digit event code for judges to join with (EVT-4). `random` is injectable for tests. */
export function generateEventCode(taken: ReadonlySet<string>, random: () => number = Math.random) {
  for (let tries = 0; tries < 50; tries++) {
    const code = String(100000 + Math.floor(random() * 900000));
    if (!taken.has(code)) return code;
  }
  throw new Error("Could not find a free event code.");
}

/** Seats can be raised any time, but never cut below the people already registered. */
export function capacityIssue(capacity: number, registered: number): string | null {
  if (!Number.isInteger(capacity) || capacity < 1) return "Enter a whole number of seats.";
  if (capacity < registered)
    return `${registered} people have registered. Seats cannot go below that.`;
  return null;
}
