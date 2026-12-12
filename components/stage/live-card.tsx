import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { LiveBadge } from "@/components/ui/badge";
import { findCategory, type MockEvent } from "@/lib/mock/data";
import { liveBattles } from "@/lib/mock/show";

/** A running event, with its current battle where known, linking to its live view. */
export function LiveCard({ event }: { event: MockEvent }) {
  const battle = liveBattles[event.id];
  // Events from the database carry no battle summary here, so the card names the event and the
  // live view shows the battle.
  if (!battle) {
    return (
      <Link
        href={`/live/${event.id}`}
        className="tile-tint border-primary/50 bg-surface card-lift block rounded-3xl border p-4"
      >
        <p className="flex items-center gap-2 text-xs">
          <LiveBadge />
          <span className="text-muted truncate">
            {[event.venue, event.city].filter(Boolean).join(" · ")}
          </span>
        </p>
        <p className="display-title my-3 text-xl">{event.name}</p>
        <p className="text-accent text-right text-xs font-semibold">Watch live</p>
      </Link>
    );
  }
  return (
    <Link
      href={`/live/${event.id}`}
      className="tile-tint border-primary/50 bg-surface card-lift block rounded-3xl border p-4"
    >
      <p className="flex items-center gap-2 text-xs">
        <LiveBadge />
        <span className="text-muted truncate">
          {event.name} · {findCategory(battle.categoryId)?.name} · {battle.stage}
        </span>
      </p>
      <p className="my-3 flex items-center gap-2">
        <Avatar name={battle.a} />
        <span className="display-title text-side-a min-w-0 flex-1 text-xl">{battle.a}</span>
        <span className="display-name text-muted text-base">vs</span>
        <span className="display-title text-side-b min-w-0 flex-1 text-right text-xl">
          {battle.b}
        </span>
        <Avatar name={battle.b} ring="b" />
      </p>
      <p className="flex justify-between gap-3 text-xs">
        <span className="text-muted">
          Round {battle.round} of {battle.rounds}
        </span>
        <span className="text-accent font-semibold">Watch live</span>
      </p>
    </Link>
  );
}
