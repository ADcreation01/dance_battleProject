import { LiveBadge } from "@/components/ui/badge";
import type { Flow, Match } from "@/lib/mock/show";
import { cn } from "@/lib/utils";

function Row({ match, side }: { match: Match; side: "a" | "b" }) {
  const { name, wins } = match[side];
  const other = match[side === "a" ? "b" : "a"].wins;
  const won = wins !== undefined && other !== undefined && wins > other;
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 px-2.5 py-2 text-xs",
        match.live && "border-l-[3px]",
        match.live && (side === "a" ? "border-l-side-a" : "border-l-side-b"),
        !name || (other !== undefined && !won) ? "text-muted" : "text-foreground",
        won && "font-bold",
      )}
    >
      {name ? (
        <span className="truncate">{name}</span>
      ) : (
        <span>
          <span aria-hidden>TBD</span>
          <span className="sr-only">To be decided</span>
        </span>
      )}
      {wins !== undefined && (
        <span className={cn(won && "text-success")}>
          <span className="sr-only">rounds won: </span>
          {wins}
        </span>
      )}
    </div>
  );
}

/** Knockout rounds side by side. Scrolls sideways when the phone is too narrow. */
export function Bracket({ rounds }: { rounds: NonNullable<Flow["rounds"]> }) {
  return (
    <div
      className="-mx-4.5 overflow-x-auto px-4.5 pb-2"
      tabIndex={0}
      role="group"
      aria-label="Bracket"
    >
      <div className="flex items-stretch gap-2">
        {rounds.map((round) => (
          <div key={round.name} className="flex min-w-24 flex-1 basis-0 flex-col sm:min-w-44">
            <h3 className="display-name text-muted mb-2 text-xs tracking-widest">{round.name}</h3>
            <ol className="flex flex-1 flex-col justify-around gap-3">
              {round.matches.map((match, index) => (
                <li
                  key={index}
                  className={cn(
                    "bg-surface overflow-hidden rounded-xl border",
                    match.live && "border-danger",
                  )}
                >
                  {match.live && (
                    <div className="flex justify-end px-1.5 pt-1.5">
                      <LiveBadge />
                    </div>
                  )}
                  <Row match={match} side="a" />
                  <Row match={match} side="b" />
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}
