// What the dancer's entries look like in the screens, built from the entries table with its payments
// and ticket. A rejected payment sends the entry back to "pending_payment" in the database; the
// screens call that "rejected" so the dancer sees why and can upload again.
import type { Registration, RegistrationStatus } from "@/lib/mock/registrations";

export type EntryRow = {
  id: string;
  entry_no: number;
  category_id: string;
  /** Set on the entries that follow the first one of a registration. */
  lead_entry_id?: string | null;
  status: string;
  created_at: string;
  payments: readonly {
    utr: string;
    status: string;
    reject_reason: string | null;
    created_at: string;
  }[];
  tickets:
    | readonly { id: string; checked_in_at: string | null }[]
    | { id: string; checked_in_at: string | null }
    | null;
};

/**
 * The person's registrations. Entries made together share one payment and one ticket, which belong
 * to the first entry (the lead); the entries that follow it are folded into it, so the lead is the
 * one line the person sees.
 */
export function toRegistrations(rows: readonly EntryRow[], displayName: string): Registration[] {
  const followers = new Map<string, EntryRow[]>();
  for (const row of rows) {
    if (row.lead_entry_id && row.status !== "cancelled") {
      followers.set(row.lead_entry_id, [...(followers.get(row.lead_entry_id) ?? []), row]);
    }
  }
  return rows.flatMap((row) => {
    if (row.lead_entry_id) return [];
    const registration = toRegistration(row, displayName);
    if (!registration) return [];
    const more = (followers.get(row.id) ?? []).sort((a, b) =>
      a.created_at.localeCompare(b.created_at),
    );
    return [
      more.length > 0
        ? { ...registration, categoryIds: [row.category_id, ...more.map((m) => m.category_id)] }
        : registration,
    ];
  });
}

export function toRegistration(row: EntryRow, displayName: string): Registration | null {
  if (row.status === "cancelled") return null;
  const latest = [...row.payments].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const ticket = Array.isArray(row.tickets) ? row.tickets[0] : row.tickets;

  let status: RegistrationStatus;
  if (row.status === "approved" || row.status === "no_show") status = "approved";
  else if (row.status === "pending_review") status = "pending_review";
  else if (row.status === "rejected" || latest?.status === "rejected") status = "rejected";
  else status = "pending_payment";

  return {
    id: row.id,
    entryNo: row.entry_no,
    categoryId: row.category_id,
    displayName,
    status,
    createdAt: row.created_at,
    ...(latest ? { submittedAt: latest.created_at, utr: latest.utr } : {}),
    ...(status === "rejected" && latest?.reject_reason
      ? { rejectReason: latest.reject_reason }
      : {}),
    ...(ticket?.checked_in_at ? { checkedInAt: ticket.checked_in_at } : {}),
  };
}
