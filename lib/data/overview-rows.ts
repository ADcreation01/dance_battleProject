// PAY-3: the figures on the organizer's overview and the lines of the registrations table, worked
// out from the event's rows. Pure functions, so they are tested without a database.
import { holdsSeat } from "./event-builder-rows";

export type CategoryFigures = {
  id: string;
  name: string;
  capacity: number;
  /** Entries holding a seat: waiting to pay, waiting for review, approved. */
  registered: number;
  approved: number;
  /** Paid and waiting for an approver. */
  pending: number;
  /** Payments an approver turned down. The dancer can pay again, so this is a count of payments. */
  rejected: number;
  approvedPaise: number;
  checkedIn: number;
  tickets: number;
};

export type Figures = {
  rows: CategoryFigures[];
  registered: number;
  approved: number;
  pending: number;
  rejected: number;
  approvedPaise: number;
  checkedIn: { checkedIn: number; total: number };
};

export function summarize(
  categories: readonly { id: string; name: string; capacity: number }[],
  entries: readonly { category_id: string; status: string }[],
  payments: readonly { category_id: string; status: string; amount_paise: number }[],
  tickets: readonly { category_id: string; checked_in: boolean }[],
): Figures {
  const rows = categories.map((c): CategoryFigures => {
    const own = entries.filter((e) => e.category_id === c.id);
    const paid = payments.filter((p) => p.category_id === c.id);
    const door = tickets.filter((t) => t.category_id === c.id);
    return {
      id: c.id,
      name: c.name,
      capacity: c.capacity,
      registered: own.filter((e) => holdsSeat(e.status)).length,
      approved: own.filter((e) => e.status === "approved" || e.status === "no_show").length,
      pending: own.filter((e) => e.status === "pending_review").length,
      rejected: paid.filter((p) => p.status === "rejected").length,
      approvedPaise: paid
        .filter((p) => p.status === "approved")
        .reduce((n, p) => n + p.amount_paise, 0),
      checkedIn: door.filter((t) => t.checked_in).length,
      tickets: door.length,
    };
  });
  const sum = (pick: (row: CategoryFigures) => number) =>
    rows.reduce((total, row) => total + pick(row), 0);
  return {
    rows,
    registered: sum((r) => r.registered),
    approved: sum((r) => r.approved),
    pending: sum((r) => r.pending),
    rejected: sum((r) => r.rejected),
    approvedPaise: sum((r) => r.approvedPaise),
    checkedIn: { checkedIn: sum((r) => r.checkedIn), total: sum((r) => r.tickets) },
  };
}

export type EntryStatus =
  "pending_payment" | "pending_review" | "approved" | "rejected" | "cancelled" | "no_show";

export const entryStatuses: readonly EntryStatus[] = [
  "approved",
  "pending_review",
  "pending_payment",
  "rejected",
  "cancelled",
  "no_show",
];

export const entryStatusLabel: Record<EntryStatus, string> = {
  approved: "Approved",
  pending_review: "Pending",
  pending_payment: "Awaiting payment",
  rejected: "Rejected",
  cancelled: "Cancelled",
  no_show: "No-show",
};

export const entryStatusTone: Record<EntryStatus, "success" | "gold" | "danger" | "neutral"> = {
  approved: "success",
  pending_review: "gold",
  pending_payment: "neutral",
  rejected: "danger",
  cancelled: "neutral",
  no_show: "danger",
};

export const toEntryStatus = (value: string): EntryStatus =>
  (entryStatuses as readonly string[]).includes(value) ? (value as EntryStatus) : "pending_payment";

export type RegistrationLine = {
  /** Entry number as shown, like "0071". */
  no: string;
  name: string;
  categoryId: string;
  categoryName: string;
  status: EntryStatus;
  utr: string | null;
  checkedIn: boolean;
};

type EntryRow = {
  id: string;
  entry_no: number;
  category_id: string;
  status: string;
  user_id: string | null;
  crew_id: string | null;
};

/** The newest payment of each entry gives its UTR; names come from profiles and crews. */
export function toRegistrationLines(
  entries: readonly EntryRow[],
  categories: Readonly<Record<string, string>>,
  names: { people: Readonly<Record<string, string>>; crews: Readonly<Record<string, string>> },
  payments: readonly { entry_id: string; utr: string; created_at: string }[],
  checkedIn: ReadonlySet<string>,
): RegistrationLine[] {
  const utr = new Map<string, { utr: string; at: string }>();
  for (const p of payments) {
    const seen = utr.get(p.entry_id);
    if (!seen || p.created_at > seen.at) utr.set(p.entry_id, { utr: p.utr, at: p.created_at });
  }
  return [...entries]
    .sort((a, b) => a.entry_no - b.entry_no)
    .map((e) => ({
      no: String(e.entry_no).padStart(4, "0"),
      name:
        (e.user_id ? names.people[e.user_id] : e.crew_id ? names.crews[e.crew_id] : undefined) ??
        "Dancer",
      categoryId: e.category_id,
      categoryName: categories[e.category_id] ?? "",
      status: toEntryStatus(e.status),
      utr: utr.get(e.id)?.utr ?? null,
      checkedIn: checkedIn.has(e.id),
    }));
}
