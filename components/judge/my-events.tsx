"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSession } from "@/lib/auth/session";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { whenLabel } from "@/lib/events/sales";

/**
 * JDG-1: events the person was already invited to judge. An invite attaches when they log in,
 * so they open the event here without needing the 6-digit code.
 */
export function MyJudgeEvents() {
  const { session } = useSession();
  const { findEvent } = useCatalogue();

  const ids = [
    ...new Set(
      (session?.staff ?? [])
        .filter((s) => s.role === "judge" || s.role === "head_judge")
        .map((s) => s.eventId),
    ),
  ];
  const events = ids.flatMap((id) => {
    const event = findEvent(id);
    return event && event.status !== "past" ? [event] : [];
  });
  if (events.length === 0) return null;

  return (
    <section aria-labelledby="my-judge-events" className="flex flex-col gap-2">
      <h2 id="my-judge-events" className="text-muted text-xs font-semibold tracking-wide uppercase">
        Your events
      </h2>
      <ul className="flex flex-col gap-2">
        {events.map((event) => (
          <li key={event.id}>
            <Link
              href={`/judge/${event.id}`}
              className="bg-surface flex min-h-14 items-center justify-between gap-3 rounded-xl px-4 py-3"
            >
              <span className="flex flex-col">
                <span className="text-foreground font-display text-base">{event.name}</span>
                <span className="text-muted text-xs">
                  {whenLabel(event.startsAt)} · {event.city}
                </span>
              </span>
              <ChevronRight aria-hidden className="text-muted size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
