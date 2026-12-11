import { Crown } from "lucide-react";
import Link from "next/link";
import { formatDayMonth, formatMonth, formatPrice } from "@/lib/format";
import type { MockCategory, MockEvent } from "@/lib/mock/data";
import { championOf } from "@/lib/mock/show";
import { PosterArt } from "./poster-art";

/** `base` is "/dancer/events" inside the app, so a tap stays in the phone layout. */
export function EventCard({
  event,
  from,
  base = "/event",
}: {
  event: MockEvent;
  from: number | null;
  base?: string;
}) {
  return (
    <Link
      href={`${base}/${event.slug}`}
      className="rounded-card bg-surface card-lift block overflow-hidden border"
    >
      <PosterArt art={event.art} ghost={event.shortName.split(" ")[0]} className="h-32 p-3.5">
        <p className="display-title text-3xl">{event.shortName}</p>
        <p className="display-name mt-1 text-xs tracking-wide">
          {formatDayMonth(event.startsAt)} · {event.city}
        </p>
      </PosterArt>
      <div className="p-3.5">
        <p className="font-semibold">{event.venue}</p>
        <p className="text-muted text-xs">
          {event.styles.join(" · ")}
          {from !== null && ` · from ${formatPrice(from)}`}
        </p>
      </div>
    </Link>
  );
}

/** A finished event with its first champion. */
export function PastEventCard({
  event,
  categories,
  base = "/event",
}: {
  event: MockEvent;
  categories: readonly MockCategory[];
  base?: string;
}) {
  const category = categories.filter((c) => c.eventId === event.id).find((c) => championOf(c.id));
  const champion = category && championOf(category.id);
  return (
    <Link
      href={`${base}/${event.slug}`}
      className="rounded-card bg-surface card-lift block border p-3.5"
    >
      <p className="display-name text-xl">{event.name}</p>
      <p className="text-muted text-xs">
        {formatMonth(event.startsAt)} · {event.city}
        {event.turnout && ` · ${event.turnout}`}
      </p>
      {champion && (
        <div className="mt-3 flex items-center gap-3 border-t pt-3">
          <Crown aria-hidden className="text-gold size-5.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{champion.name}</p>
            <p className="text-muted text-xs">Champion · {category.name}</p>
          </div>
          <span className="text-accent text-xs font-semibold">Results</span>
        </div>
      )}
    </Link>
  );
}
