import { Crown } from "lucide-react";
import { ScreenFooter, ScreenHeader } from "./screen-frame";
import { champion, championBracket, type ChampMatch } from "@/lib/mock/screen";
import { cn } from "@/lib/utils";

function MatchBox({ match }: { match: ChampMatch }) {
  const row = (name: string, wins: number, won: boolean) => (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-4 py-3 text-[26px]",
        won ? "font-bold" : "text-muted",
      )}
    >
      <span className="truncate">{name}</span>
      <span className={cn("font-mono", won && "text-success")}>{wins}</span>
    </div>
  );
  return (
    <div className="bg-surface w-[300px] divide-y overflow-hidden rounded-2xl border">
      {row(match.a, match.winsA, match.winsA > match.winsB)}
      {row(match.b, match.winsB, match.winsB > match.winsA)}
    </div>
  );
}

/** LIVE-3: the finished bracket and the champion. Gold is for champions only. */
export function ChampionView({ eventName }: { eventName: string }) {
  return (
    <div className="relative h-full w-full">
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(900px 700px at 72% 45%, color-mix(in srgb, var(--gold) 25%, transparent), transparent 65%), radial-gradient(800px 600px at 0% 100%, color-mix(in srgb, var(--primary) 35%, transparent), transparent 70%)",
        }}
      />
      <ScreenHeader eventName={eventName} subtitle={champion.category.toUpperCase()} live={false} />

      <div className="absolute top-[190px] left-16 flex gap-10">
        {championBracket.map((round) => (
          <section key={round.name} aria-label={round.name} className="flex h-[700px] flex-col">
            <h2 className="display-name text-muted mb-4 text-[22px] tracking-[0.1em]">
              {round.name.toUpperCase()}
            </h2>
            <div className="flex flex-1 flex-col justify-around gap-6">
              {round.matches.map((m) => (
                <MatchBox key={`${m.a}-${m.b}`} match={m} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="absolute top-[170px] right-28 w-[760px] text-center">
        <Crown
          aria-hidden
          className="text-gold mx-auto size-40 drop-shadow-[0_0_30px_color-mix(in_srgb,var(--gold)_60%,transparent)]"
        />
        <p className="display-name text-gold mt-2 text-[40px] tracking-[0.3em]">CHAMPION</p>
        <p className="display-title my-3 text-[190px] leading-none">{champion.name}</p>
        <p className="display-name text-gold/80 text-[34px] tracking-[0.06em]">
          {champion.line.toUpperCase()}
        </p>
        <ul className="mt-12 flex justify-center gap-5">
          {champion.facts.map((f) => (
            <li key={f.label} className="border-gold/50 bg-gold/10 rounded-2xl border-2 px-8 py-4">
              <b className="display-title text-gold block text-[56px]">{f.value}</b>
              <span className="text-muted text-[20px]">{f.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <ScreenFooter label="UP NEXT" url="battlekrew.app/live/winter-clash">
        <b className="display-title text-[34px]">{champion.upNext}</b>
      </ScreenFooter>
    </div>
  );
}
