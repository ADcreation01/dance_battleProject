"use client";

// The overview numbers for the sample event, kept in step with the approval queue and the gate list.
import { countCheckedIn } from "@/lib/tickets/check-in";
import { categoriesOf } from "./data";
import { categoryFigures } from "./organizer";
import { usePayments } from "./payments-store";
import { useTickets } from "./gate-store";

export function useEventFigures(eventId: string) {
  const { pending, decided } = usePayments();
  const tickets = useTickets();
  const rows = categoriesOf(eventId).map((category) => {
    const waiting = pending.filter((p) => p.categoryId === category.id).length;
    const rejectedNow = decided.filter(
      (d) => d.decision === "rejected" && d.item.categoryId === category.id,
    ).length;
    const figures = categoryFigures(category.id, waiting, rejectedNow);
    return { ...figures, checkIns: countCheckedIn(tickets, category.id) };
  });
  const sum = (pick: (row: (typeof rows)[number]) => number) =>
    rows.reduce((total, row) => total + pick(row), 0);
  return {
    rows,
    registered: sum((r) => r.registered),
    approved: sum((r) => r.approved),
    pending: sum((r) => r.pending),
    rejected: sum((r) => r.rejected),
    approvedPaise: sum((r) => r.approvedPaise),
    checkedIn: countCheckedIn(tickets),
  };
}
