// The approval queue (PAY-2) built from the payments table. One payment is one line in the queue:
// the id is the payment's, so a dancer who uploads again after a rejection appears as a new line.
import type { Decided } from "@/lib/mock/payments-store";
import type { KnownUtr, PaymentItem } from "@/lib/payments/review";

export type PaymentRow = {
  id: string;
  utr: string;
  amount_paise: number;
  status: string;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  proof_path: string;
  entries: {
    id: string;
    entry_no: number;
    user_id: string | null;
    crew_id: string | null;
    category_id: string;
    categories: { price_paise: number };
  };
  /** The entries that follow this one when several categories were paid together. */
  followers?: readonly { category_id: string; price_paise: number }[];
};

export type Names = {
  people: Readonly<Record<string, string>>;
  crews: Readonly<Record<string, string>>;
};

const nameOf = (row: PaymentRow, names: Names) =>
  (row.entries.crew_id && names.crews[row.entries.crew_id]) ||
  (row.entries.user_id && names.people[row.entries.user_id]) ||
  "Dancer";

function toItem(row: PaymentRow, names: Names): PaymentItem {
  return {
    id: row.id,
    name: nameOf(row, names),
    categoryId: row.entries.category_id,
    ...(row.followers && row.followers.length > 0
      ? { categoryIds: [row.entries.category_id, ...row.followers.map((f) => f.category_id)] }
      : {}),
    expectedPaise:
      row.entries.categories.price_paise +
      (row.followers ?? []).reduce((sum, f) => sum + f.price_paise, 0),
    paidPaise: row.amount_paise,
    utr: row.utr,
    submittedAt: row.created_at,
    entryNo: row.entries.entry_no,
    proofPath: row.proof_path,
  };
}

export function toQueue(rows: readonly PaymentRow[], names: Names) {
  // Newest first, as the approver sees them.
  const byNewest = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const pending = byNewest.filter((r) => r.status === "submitted").map((r) => toItem(r, names));
  const decided: Decided[] = [...rows]
    .filter((r) => r.status === "approved" || r.status === "rejected")
    .sort((a, b) => (b.reviewed_at ?? b.created_at).localeCompare(a.reviewed_at ?? a.created_at))
    .map((r) => ({
      item: toItem(r, names),
      decision: r.status === "approved" ? ("approved" as const) : ("rejected" as const),
      ...(r.reject_reason ? { reason: r.reject_reason } : {}),
    }));
  const known: KnownUtr[] = rows
    .filter((r) => r.status === "approved")
    .map((r) => ({ utr: r.utr, entryId: r.entries.id, name: nameOf(r, names) }));
  return { pending, decided, known };
}
