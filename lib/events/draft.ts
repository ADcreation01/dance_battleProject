// EVT-1, EVT-3, EVT-5: the event an organizer is building, what it needs before it can go live,
// and the rules for closing registration and for deleting or cancelling.
import type { Format } from "@/lib/mock/data";
import { judgeIssues, type JudgeDraft } from "./judge-profile";
import { cleanStyle, defaultCategoryName, styleIssue } from "./styles";
import { templates, type JudgingMethod } from "./templates";

export type CategoryDraft = {
  id: string;
  name: string;
  /** The dance style this category sits under: a preset or one the organizer typed. "" until set. */
  style: string;
  /** The base format. A custom category picks one, and runs like it. */
  format: Format;
  entrySize: number;
  rounds: number;
  judges: number;
  method: JudgingMethod;
  criteria: string[];
  /** The organizer's own explanation of how it is judged, shown with the automatic one. */
  judgingNote: string;
  /** Winner prizes for 1st, 2nd and 3rd place, as typed. Blank means no prize for that place. */
  prizes: string[];
  /** Whole rupees as typed. Stored as paise when saved (see priceToPaise). */
  priceRupees: number;
  capacity: number;
  ageMin: number | null;
  ageMax: number | null;
};

/** The organizer's bank account for transfers, as typed (EVT-1, PAY-1). */
export type BankDraft = {
  accountName: string;
  accountNumber: string;
  ifsc: string;
  /** Optional: the IFSC code already says which bank. */
  bankName: string;
};

export const emptyBank = (): BankDraft => ({
  accountName: "",
  accountNumber: "",
  ifsc: "",
  bankName: "",
});

/** Spaces and dashes are allowed when typing an account number or IFSC; they are dropped when saved. */
export const cleanAccountNumber = (value: string) => value.replace(/[\s-]/g, "");
export const cleanIfsc = (value: string) => value.replace(/\s/g, "").toUpperCase();

export const isAccountNumber = (value: string) => /^\d{9,18}$/.test(cleanAccountNumber(value));
/** Four letters, a zero, then six letters or digits: HDFC0001234. */
export const isIfsc = (value: string) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc(value));

/** True once any bank field has something in it. */
export const bankStarted = (b: BankDraft) =>
  [b.accountName, b.accountNumber, b.ifsc, b.bankName].some((v) => v.trim() !== "");

/** What is wrong with a bank account that has been started. Empty for a blank or a complete one. */
export function bankIssues(b: BankDraft): string[] {
  if (!bankStarted(b)) return [];
  const issues: string[] = [];
  if (!b.accountName.trim()) issues.push("Enter the account holder name.");
  if (!isAccountNumber(b.accountNumber)) {
    issues.push("Enter the account number: 9 to 18 digits.");
  }
  if (!isIfsc(b.ifsc)) issues.push("Enter a valid IFSC code, like HDFC0001234.");
  return issues;
}

/** A complete, valid bank account. */
export const bankComplete = (b: BankDraft) => bankStarted(b) && bankIssues(b).length === 0;

/** The bank account as the database stores it. Null when none was entered. */
export function bankToRow(b: BankDraft) {
  if (!bankComplete(b)) return null;
  return {
    account_name: b.accountName.trim(),
    account_number: cleanAccountNumber(b.accountNumber),
    ifsc: cleanIfsc(b.ifsc),
    ...(b.bankName.trim() ? { bank: b.bankName.trim() } : {}),
  };
}

/** The stored bank account back into what the form edits. */
export function bankFromRow(row: unknown): BankDraft {
  const o =
    row && typeof row === "object" && !Array.isArray(row) ? (row as Record<string, unknown>) : {};
  const text = (key: string) => (typeof o[key] === "string" ? (o[key] as string) : "");
  return {
    accountName: text("account_name"),
    accountNumber: text("account_number"),
    ifsc: text("ifsc"),
    bankName: text("bank"),
  };
}

/** Tickets for people who only watch (EVT-1): one price and a number of places per event. */
export type AudienceDraft = {
  on: boolean;
  /** Whole rupees as typed; 0 is a free ticket. */
  priceRupees: number;
  seats: number;
};

export const emptyAudience = (): AudienceDraft => ({ on: false, priceRupees: 0, seats: 100 });

/** What is wrong with the audience tickets. Nothing is checked while they are off. */
export function audienceIssues(a: AudienceDraft): string[] {
  if (!a.on) return [];
  const issues: string[] = [];
  if (!Number.isInteger(a.seats) || a.seats < 1) issues.push("Allow at least 1 audience place.");
  else if (a.seats > 5000) issues.push("Audience places cannot be more than 5000.");
  if (!Number.isInteger(a.priceRupees) || a.priceRupees < 0) {
    issues.push("Enter a whole number of rupees for the audience ticket.");
  } else if (a.priceRupees > 100000) issues.push("The audience ticket price is too high.");
  return issues;
}

export type EventDraft = {
  /** The draft's row in the events table once it has been saved. Empty in the preview. */
  eventId: string;
  title: string;
  /** When the event starts: "YYYY-MM-DD" and "HH:MM", both IST. */
  date: string;
  time: string;
  /**
   * The rest of the schedule, as "YYYY-MM-DDTHH:MM" in IST (what a date-and-time field holds).
   * Empty until chosen. Tickets can still be sold after the event has started.
   */
  endsAt: string;
  salesOpenAt: string;
  salesCloseAt: string;
  venue: string;
  /** The venue pin on the map (EVT-1). Null until picked. */
  venueLat: number | null;
  venueLng: number | null;
  city: string;
  about: string;
  /** Name of the chosen poster image. The file itself is uploaded in step 4. */
  poster: string;
  categories: CategoryDraft[];
  audience: AudienceDraft;
  /** The judges shown on the event page, with their details. Invites by email are separate. */
  judges: JudgeDraft[];
  judgeEmails: string[];
  upiId: string;
  bank: BankDraft;
  step: number;
};

export const emptyDraft = (): EventDraft => ({
  eventId: "",
  title: "",
  date: "",
  time: "11:00",
  endsAt: "",
  salesOpenAt: "",
  salesCloseAt: "",
  venue: "",
  venueLat: null,
  venueLng: null,
  city: "",
  about: "",
  poster: "",
  categories: [],
  audience: emptyAudience(),
  judges: [],
  judgeEmails: [],
  upiId: "",
  bank: emptyBank(),
  step: 1,
});

/**
 * A new category with everything from its format template filled in. With a style it is named
 * after it ("Breaking 1v1").
 */
export function newCategory(format: Format, id: string, style = ""): CategoryDraft {
  const t = templates[format];
  const clean = cleanStyle(style);
  return {
    id,
    name: defaultCategoryName(clean, format),
    style: clean,
    format,
    entrySize: t.entrySize,
    rounds: t.rounds,
    judges: t.judges,
    method: t.method,
    criteria: [...t.criteria],
    judgingNote: "",
    prizes: ["", "", ""],
    priceRupees: 0,
    capacity: format === "workshop" ? 30 : 32,
    ageMin: null,
    ageMax: null,
  };
}

/**
 * A category the organizer names themselves, such as "Under 16 showdown". It runs like its base
 * format (bracket, scores or audition) but can have its own team size.
 */
export function customCategory(
  input: { name: string; style: string; format: Format; entrySize: number },
  id: string,
): CategoryDraft {
  return {
    ...newCategory(input.format, id, input.style),
    name: input.name.trim(),
    entrySize: input.entrySize,
  };
}

/** Changing the format re-applies the template, but keeps the name, price and limits typed. */
export function changeFormat(category: CategoryDraft, format: Format): CategoryDraft {
  const fresh = newCategory(format, category.id, category.style);
  const nameWasDefault = category.name === defaultCategoryName(category.style, category.format);
  return {
    ...fresh,
    name: nameWasDefault ? fresh.name : category.name,
    judgingNote: category.judgingNote,
    prizes: category.prizes,
    priceRupees: category.priceRupees,
    capacity: category.capacity,
    ageMin: category.ageMin,
    ageMax: category.ageMax,
  };
}

export const priceToPaise = (rupees: number) => Math.round(rupees * 100);

/** IST wall-clock time to an ISO string in UTC. IST is UTC+5:30 all year. */
export function istToUtc(date: string, time: string): string {
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

/** "YYYY-MM-DDTHH:MM" (a date-and-time field's value, IST) to an ISO string in UTC. */
export const istLocalToUtc = (local: string): string =>
  new Date(`${local.slice(0, 16)}:00+05:30`).toISOString();

/** The event's start as a date-and-time field value. Empty until a date is chosen. */
export const startLocal = (draft: Pick<EventDraft, "date" | "time">): string =>
  draft.date ? `${draft.date}T${draft.time || "00:00"}` : "";

/**
 * What is wrong with the order of the schedule. Only compares what has been filled in, so a half
 * finished draft shows no error until both dates of a pair exist. Values are "YYYY-MM-DDTHH:MM",
 * which sort as text in time order.
 */
export function scheduleIssues(
  draft: Pick<EventDraft, "date" | "time" | "endsAt" | "salesOpenAt" | "salesCloseAt">,
): { endsAt?: string; salesOpenAt?: string; salesCloseAt?: string } {
  const start = startLocal(draft);
  const issues: { endsAt?: string; salesOpenAt?: string; salesCloseAt?: string } = {};
  if (start && draft.endsAt && draft.endsAt <= start) {
    issues.endsAt = "The event must end after it starts.";
  }
  if (draft.salesOpenAt && draft.salesCloseAt && draft.salesCloseAt <= draft.salesOpenAt) {
    issues.salesCloseAt = "Tickets must close after they open.";
  } else if (draft.endsAt && draft.salesCloseAt && draft.salesCloseAt > draft.endsAt) {
    issues.salesCloseAt = "Tickets must close before the event ends.";
  }
  return issues;
}

/** "name@bank": letters, digits, dot, dash or underscore, then @ and the bank handle. */
export const isUpiId = (value: string) => /^[\w.-]{2,}@[a-z]{2,}$/i.test(value.trim());

/** Payment: a UPI ID, a bank account, or both. At least one, and each one entered must be valid. */
export function paymentIssues(draft: Pick<EventDraft, "upiId" | "bank">): string[] {
  const issues: string[] = [];
  const upi = draft.upiId.trim();
  if (upi && !isUpiId(upi)) issues.push("Enter a valid UPI ID, like name@bank.");
  issues.push(...bankIssues(draft.bank));
  if (!upi && !bankStarted(draft.bank)) {
    issues.push("Add a payment method: your UPI ID or your bank account.");
  }
  return issues;
}

/** What is missing before the event can be published. Empty means it can go live. */
export function publishIssues(draft: EventDraft): string[] {
  const issues: string[] = [];
  if (!draft.title.trim()) issues.push("Add an event name.");
  if (!draft.poster) issues.push("Add a poster.");
  if (!draft.date) issues.push("Choose the event date.");
  if (!draft.venue.trim()) issues.push("Add the venue.");
  if (draft.venueLat === null || draft.venueLng === null) issues.push("Pick the venue on the map.");
  if (draft.categories.length === 0) issues.push("Add at least one category.");
  if (draft.categories.some((c) => styleIssue(c.style))) {
    issues.push("Give every category a dance style.");
  }
  issues.push(...audienceIssues(draft.audience));
  issues.push(...judgeIssues(draft.judges));
  issues.push(...paymentIssues(draft));
  if (!draft.endsAt) issues.push("Set when the event ends.");
  if (!draft.salesOpenAt) issues.push("Set when tickets open.");
  if (!draft.salesCloseAt) issues.push("Set when tickets close.");
  issues.push(...Object.values(scheduleIssues(draft)));
  return issues;
}

/**
 * EVT-3: tickets are on sale from the opening time to the closing time, both exact, or until the
 * seats are gone. The window can run past the event's start. An empty side has no limit.
 */
export function registrationOpen(
  category: Pick<CategoryDraft, "capacity">,
  registered: number,
  window: { opensAt?: string | null; closesAt?: string | null },
  now: Date,
): boolean {
  if (registered >= category.capacity) return false;
  if (window.opensAt && now.getTime() < Date.parse(window.opensAt)) return false;
  if (window.closesAt && now.getTime() >= Date.parse(window.closesAt)) return false;
  return true;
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
