import { Crown } from "lucide-react";
import { ScreenFooter, ScreenHeader } from "./screen-frame";
import type { ChampMatch, ChampionData } from "@/lib/screen/champion";
import { cn } from "@/lib/utils";

function MatchBox({
  match,
  narrow,
  compact,
}: {
  match: ChampMatch;
  narrow: boolean;
  compact: boolean;
}) {
  const row = (name: string, wins: number, won: boolean) => (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-4",
        compact ? "py-1.5 text-[20px]" : "py-3 text-[26px]",
        won ? "font-bold" : "text-muted",
      )}
    >
      <span className="truncate">{name}</span>
      <span className={cn("font-mono", won && "text-success")}>{wins}</span>
    </div>
  );
  return (
    <div
      className={cn(
        "bg-surface divide-y overflow-hidden rounded-2xl border",
        narrow ? "w-[240px]" : "w-[300px]",
      )}
    >
      {row(match.a, match.winsA, match.winsA > match.winsB)}
      {row(match.b, match.winsB, match.winsB > match.winsA)}
    </div>
  );
}

/** LIVE-3: the bracket so far, and the champion once the final is decided. Gold is for champions only. */
export function ChampionView({
  eventName,
  data,
  follow,
}: {
  eventName: string;
  data: ChampionData;
  /** Where to follow on a phone, shown on the right of the footer. */
  follow: string;
}) {
  const { champion } = data;
  const narrow = data.rounds.length > 3;
  const compact = (data.rounds[0]?.matches.length ?? 0) > 4;
  const long = (champion?.name.length ?? 0) > 9;
  return (
    <div className="relative h-full w-full">
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background: champion
            ? "radial-gradient(900px 700px at 72% 45%, color-mix(in srgb, var(--gold) 25%, transparent), transparent 65%), radial-gradient(800px 600px at 0% 100%, color-mix(in srgb, var(--primary) 35%, transparent), transparent 70%)"
            : "radial-gradient(800px 600px at 0% 100%, color-mix(in srgb, var(--primary) 35%, transparent), transparent 70%)",
        }}
      />
      <ScreenHeader eventName={eventName} subtitle={data.title.toUpperCase()} live={false} />

      <div className="absolute top-[190px] left-16 flex gap-10">
        {data.rounds.map((round) => (
          <section
            key={round.name}
            aria-label={round.name}
            className="flex h-[700px] flex-col"
            style={{ gap: 0 }}
          >
            <h2 className="display-name text-muted mb-4 text-[22px] tracking-[0.1em]">
              {round.name.toUpperCase()}
            </h2>
            <div className={cn("flex flex-1 flex-col justify-around", compact ? "gap-2" : "gap-6")}>
              {round.matches.map((m, i) => (
                <MatchBox
                  key={`${round.name}-${i}`}
                  match={m}
                  narrow={narrow}
                  compact={compact && round.matches.length > 4}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="absolute top-[170px] right-16 w-[700px] text-center">
        <Crown
          aria-hidden
          className={cn(
            "mx-auto size-40",
            champion
              ? "text-gold drop-shadow-[0_0_30px_color-mix(in_srgb,var(--gold)_60%,transparent)]"
              : "text-muted/40",
          )}
        />
        <p
          className={cn(
            "display-name mt-2 text-[40px] tracking-[0.3em]",
            champion ? "text-gold" : "text-muted",
          )}
        >
          CHAMPION
        </p>
        {champion ? (
          <>
            <p
              className={cn(
                "display-title my-3 leading-none",
                long ? "text-[120px]" : "text-[190px]",
              )}
            >
              {champion.name}
            </p>
            {champion.line && (
              <p className="display-name text-gold/80 text-[34px] tracking-[0.06em]">
                {champion.line.toUpperCase()}
              </p>
            )}
            <ul className="mt-12 flex flex-wrap justify-center gap-5">
              {champion.facts.map((f) => (
                <li
                  key={f.label}
                  className="border-gold/50 bg-gold/10 rounded-2xl border-2 px-8 py-4"
                >
                  <b className="display-title text-gold block text-[56px]">{f.value}</b>
                  <span className="text-muted text-[20px]">{f.label}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="display-title text-muted my-6 text-[110px] leading-none">To be decided</p>
        )}
      </div>

      <ScreenFooter label="BRACKET" url={follow}>
        <b className="display-title text-[34px]">
          {champion ? `Congratulations, ${champion.name}!` : "The champion is decided in the final"}
        </b>
      </ScreenFooter>
    </div>
  );
}
