// EVT-3, REG-1: whether tickets can be bought right now, from the event's ticket window. The window
// is separate from the event's own start and end, so tickets can still sell after the event starts.
import { formatDayMonth, formatTime } from "@/lib/format";
import type { MockEvent } from "@/lib/mock/data";

export type SalesState = "not_open" | "open" | "closed";

type WithWindow = Pick<MockEvent, "status" | "ticketsOpenAt" | "ticketsCloseAt">;

/** An event with no window set (sample data, older events) has no extra limit. */
export function salesState(event: WithWindow, now: number): SalesState {
  if (event.status === "past") return "closed";
  if (event.ticketsOpenAt && now < Date.parse(event.ticketsOpenAt)) return "not_open";
  if (event.ticketsCloseAt && now >= Date.parse(event.ticketsCloseAt)) return "closed";
  return "open";
}

/** "17 Dec · 2:00 PM", in IST. */
export const whenLabel = (iso: string) => `${formatDayMonth(iso)} · ${formatTime(iso)}`;

/** One plain line about the ticket window for the event page. Empty when there is nothing to say. */
export function salesNote(event: WithWindow, now: number): string {
  const state = salesState(event, now);
  if (state === "not_open" && event.ticketsOpenAt) {
    return `Tickets open on ${whenLabel(event.ticketsOpenAt)}.`;
  }
  if (state === "closed") return "Ticket sales are closed.";
  if (event.ticketsCloseAt) return `Tickets on sale until ${whenLabel(event.ticketsCloseAt)}.`;
  return "";
}

/** The same checks against the clock, for server-rendered pages (a page cached for 5 s is that fresh). */
export const salesStateNow = (event: WithWindow): SalesState => salesState(event, Date.now());
export const salesNoteNow = (event: WithWindow): string => salesNote(event, Date.now());
