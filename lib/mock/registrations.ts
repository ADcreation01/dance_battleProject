// Sample registrations for the UI build. Step 4 replaces this with the entries and payments tables.
import { findCategory, findEvent, type MockCategory, type MockEvent } from "./data";

/** Matches entries.status and payments.status in the architecture, folded into one for the UI. */
export type RegistrationStatus = "pending_payment" | "pending_review" | "approved" | "rejected";

export type Registration = {
  id: string;
  /** The number printed on the ticket. Only the database has one. */
  entryNo?: number;
  categoryId: string;
  /** Every category this one registration covers, in order, when it covers more than one. One payment and one ticket cover them all. */
  categoryIds?: string[];
  /** The name shown on screens: a dancer name or the crew name. */
  displayName: string;
  roster?: string[];
  status: RegistrationStatus;
  createdAt: string;
  submittedAt?: string;
  /** 12 digits. */
  utr?: string;
  rejectReason?: string;
  checkedInAt?: string;
  /** Past events only, for example "1st". */
  result?: string;
};

export const seedRegistrations: readonly Registration[] = [
  {
    id: "bk-0042",
    categoryId: "wc-1v1-breaking",
    displayName: "Raze",
    status: "approved",
    createdAt: "2026-11-26T08:20:00Z",
    submittedAt: "2026-11-26T08:32:00Z",
    utr: "402188736612",
  },
  {
    id: "bk-0057",
    categoryId: "cc3-1v1",
    displayName: "Raze",
    status: "pending_review",
    createdAt: "2026-12-08T09:10:00Z",
    submittedAt: "2026-12-08T09:24:00Z",
    utr: "402955120478",
  },
  {
    id: "bk-0061",
    categoryId: "wc-solo-stage",
    displayName: "Raze",
    status: "rejected",
    createdAt: "2026-12-05T11:00:00Z",
    submittedAt: "2026-12-05T11:12:00Z",
    utr: "402700015533",
    rejectReason: "Amount mismatch. You paid ₹400 and the fee is ₹500.",
  },
  {
    id: "bk-0011",
    categoryId: "cc2-1v1",
    displayName: "Raze",
    status: "approved",
    createdAt: "2026-10-20T08:00:00Z",
    submittedAt: "2026-10-20T08:10:00Z",
    utr: "398821004417",
    checkedInAt: "2026-11-14T05:40:00Z",
    result: "1st",
  },
  {
    id: "bk-0007",
    categoryId: "mj-1v1",
    displayName: "Raze",
    status: "approved",
    createdAt: "2026-07-18T08:00:00Z",
    submittedAt: "2026-07-18T08:09:00Z",
    utr: "391200337756",
    checkedInAt: "2026-08-09T05:30:00Z",
    result: "Top 4",
  },
];

type Lookup = {
  findCategory: (id: string) => MockCategory | undefined;
  findEvent: (id: string) => MockEvent | undefined;
};

/** Every category one registration covers (the first when it has no list). */
export const categoryIdsOf = (registration: Registration) =>
  registration.categoryIds && registration.categoryIds.length > 0
    ? registration.categoryIds
    : [registration.categoryId];

/** Event, category and dates for one registration. Pass the live catalogue; sample data otherwise. */
export function describeRegistration(
  registration: Registration,
  lookup: Lookup = { findCategory, findEvent },
) {
  const category = lookup.findCategory(registration.categoryId);
  const event = category && lookup.findEvent(category.eventId);
  if (!category || !event) return null;
  // One registration can cover several categories: one payment, one ticket.
  const categories = categoryIdsOf(registration).flatMap((id) => {
    const found = lookup.findCategory(id);
    return found ? [found] : [];
  });
  return {
    category,
    categories,
    /** "Breaking 1v1 + Popping Solo" */
    categoryNames: categories.map((c) => c.name).join(" + "),
    totalPaise: categories.reduce((sum, c) => sum + c.pricePaise, 0),
    event,
    past: event.status === "past",
  };
}

/** "BK-WC26-0042": event initials, year and entry number, as printed under the QR code. */
export function ticketCode(registration: Registration, lookup?: Lookup) {
  const described = describeRegistration(registration, lookup);
  const initials = (described?.event.shortName ?? "BK")
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 3);
  const year = (described?.event.startsAt ?? "2026").slice(2, 4);
  return `BK-${initials}${year}-${(registration.entryNo !== undefined ? String(registration.entryNo) : registration.id.replace(/\D/g, "")).padStart(4, "0")}`;
}

/** Organizer payment details, as shown to a registrant. Never public in the real app. */
export const paymentDetails = {
  payee: "Stage Night Collective",
  upiId: "stagenight@okhdfcbank",
  bank: {
    accountName: "Stage Night Collective",
    accountNumber: "50200012345678",
    ifsc: "HDFC0001234",
    bank: "HDFC Bank, Koramangala",
  },
} as const;
