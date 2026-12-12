import { monthKey } from "@/lib/format";
import type { EventStatus, Format, MockCategory, MockEvent } from "@/lib/mock/data";

export type EventFilters = {
  status: EventStatus;
  city?: string;
  style?: string;
  /** Calendar month in IST, for example "2026-12". */
  month?: string;
  format?: Format;
};

/** Upcoming and live events come soonest first, past events newest first. */
export function filterEvents(
  events: readonly MockEvent[],
  categories: readonly MockCategory[],
  { status, city, style, month, format }: EventFilters,
): MockEvent[] {
  return events
    .filter(
      (event) =>
        event.status === status &&
        (!city || event.city === city) &&
        (!style || event.styles.includes(style)) &&
        (!month || monthKey(event.startsAt) === month) &&
        (!format ||
          categories.some(
            (c) => c.eventId === event.id && c.format === format && c.format !== "audience",
          )),
    )
    .sort((a, b) =>
      status === "past"
        ? b.startsAt.localeCompare(a.startsAt)
        : a.startsAt.localeCompare(b.startsAt),
    );
}
