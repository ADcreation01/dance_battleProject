import { Avatar } from "@/components/ui/avatar";
import { BigRing } from "./big-ring";
import { ScreenFooter, ScreenHeader } from "./screen-frame";
import type { RoundResult, Vote } from "@/lib/battle/run";
import type { Battle } from "@/lib/mock/judging";
import { cn } from "@/lib/utils";

const wide = "display-title";

function SideBlock({
  side,
  name,
  note,
  align,
}: {
  side: "a" | "b";
  name: string;
  note: string;
  align: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "absolute top-[250px] flex w-[620px] flex-col gap-3",
        align === "left" ? "left-40 items-start" : "right-40 items-end",
      )}
    >
      <div
        className={cn(
          "grid size-60 place-items-center rounded-full border-[10px]",
          side === "a" ? "border-side-a" : "border-side-b",
        )}
      >
        <Avatar name={name} ring="none" size="xl" />
      </div>
      <p className={cn(wide, "text-[150px] leading-[0.9]")}>{name}</p>
      <p
        className={cn(
          "display-name text-[30px] tracking-[0.1em]",
          side === "a" ? "text-side-a" : "text-side-b",
        )}
      >
        {note}
      </p>
    </div>
  );
}

const pip: Record<RoundResult | "now" | "next", string> = {
  a: "bg-side-a",
  b: "bg-side-b",
  tie: "bg-gold",
  now: "bg-foreground",
  next: "bg-foreground/20",
};

/**
 * LIVE-2: the battle as the crowd sees it. Judges' votes appear only when the organizer reveals
 * them, one after another, so a vote cannot be read early from this page.
 */
export function BattleView({
  eventName,
  battle,
  round,
  left,
  total,
  results,
  judges,
  shown,
  winner = null,
  upNext,
  follow,
}: {
  eventName: string;
  battle: Battle;
  round: number;
  /** Seconds left on the round clock, or null when the show has none (the ring then just says VS). */
  left: number | null;
  total: number;
  results: readonly RoundResult[];
  /** The judges who voted, with the vote once the round is closed. Empty before any are known. */
  judges: readonly { name: string; vote?: Vote }[];
  /** True once the round is closed and the votes may be shown. */
  shown: boolean;
  winner?: string | null;
  upNext: { title: string; note: string } | null;
  /** Where to follow on a phone, shown on the right of the footer. */
  follow: string;
}) {
  const roundResult = shown ? results[round - 1] : undefined;
  const winsA = results.filter((r) => r === "a").length;
  const winsB = results.filter((r) => r === "b").length;
  // The organizer team can name a winner with no round played: there are no rounds and no votes,
  // so a 0–0 score and "judges are voting" would be wrong.
  const calledByHost = !!winner && results.length === 0 && judges.length === 0;
  const [label, ...rest] = battle.label.split(" · ");
  return (
    <div className="relative h-full w-full">
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 w-1/2"
        style={{
          background:
            "radial-gradient(900px 700px at 0% 50%, color-mix(in srgb, var(--side-a) 38%, transparent), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 w-1/2"
        style={{
          background:
            "radial-gradient(900px 700px at 100% 50%, color-mix(in srgb, var(--side-b) 30%, transparent), transparent 70%)",
        }}
      />
      <ScreenHeader
        eventName={eventName}
        subtitle={`${label?.toUpperCase()} · ${rest.join(" · ").toUpperCase()}`}
      />

      <SideBlock side="a" name={battle.a.name} note={battle.a.note} align="left" />
      <SideBlock side="b" name={battle.b.name} note={battle.b.note} align="right" />

      <div className="absolute top-[300px] left-1/2 -translate-x-1/2">
        <BigRing
          left={left ?? total}
          total={total}
          size={300}
          label="VS"
          showTime={left !== null}
        />
      </div>
      {!calledByHost && (
        <p
          className="display-title absolute top-[630px] left-1/2 -translate-x-1/2 text-[72px]"
          aria-label="Rounds won"
        >
          <span className="text-side-a">{winsA}</span> –{" "}
          <span className="text-side-b">{winsB}</span>
        </p>
      )}
      <ol
        aria-label="Rounds"
        hidden={calledByHost}
        className="display-name absolute top-[730px] left-1/2 flex -translate-x-1/2 items-center gap-3 text-[22px]"
      >
        <li>ROUND</li>
        {Array.from({ length: battle.rounds }, (_, i) => {
          const done = results[i];
          return (
            <li
              key={i}
              aria-current={i + 1 === round ? "step" : undefined}
              className={cn(
                "h-2.5 w-10 rounded-md",
                pip[done ?? (i + 1 === round ? "now" : "next")],
              )}
            />
          );
        })}
      </ol>

      <section
        aria-label="Judges"
        className="absolute inset-x-0 top-[790px] flex justify-center gap-6"
      >
        {judges.length === 0 && !winner && (
          <p className="text-muted display-name text-[34px] tracking-[0.1em]">JUDGES ARE VOTING</p>
        )}
        {calledByHost && (
          <p className="text-muted display-name text-[34px] tracking-[0.1em]">
            DECIDED BY THE HOST
          </p>
        )}
        {judges.map((judge, index) => {
          const vote = shown ? judge.vote : undefined;
          const side = vote === "a" || vote === "b" ? vote : null;
          return (
            <div
              key={judge.name}
              style={shown ? { animationDelay: `${index * 450}ms` } : undefined}
              className={cn(
                "flex w-[420px] items-center gap-4 rounded-2xl border-2 px-5 py-3",
                shown ? "reveal-pop bg-surface" : "bg-surface/60 opacity-70",
                side === "a" && "border-side-a",
                side === "b" && "border-side-b",
                vote === "tie" && "border-gold",
              )}
            >
              <Avatar name={judge.name} ring="none" size="lg" />
              <div className="min-w-0">
                <small className="text-muted block text-[17px]">{judge.name}</small>
                <b className="display-title block text-[44px]">
                  {vote === undefined ? "· · ·" : vote === "tie" ? "TIE" : battle[vote].name}
                </b>
              </div>
            </div>
          );
        })}
      </section>

      {winner && (
        <p
          role="status"
          className="display-title bg-primary text-primary-foreground reveal-pop absolute inset-x-[460px] top-[900px] z-20 rounded-2xl py-3 text-center text-[44px]"
        >
          {winner} wins the battle
        </p>
      )}
      {!winner && shown && roundResult && (
        <p
          role="status"
          className="display-title bg-primary text-primary-foreground reveal-pop absolute inset-x-[560px] top-[900px] z-20 rounded-2xl py-3 text-center text-[44px]"
        >
          {roundResult === "tie"
            ? "Tied: extension round"
            : `${battle[roundResult].name} wins round ${round}`}
        </p>
      )}

      <ScreenFooter label="UP NEXT" url={follow}>
        {upNext ? (
          <>
            <b className="display-title text-[34px]">{upNext.title}</b>
            <span className="text-muted text-[22px]">{upNext.note}</span>
          </>
        ) : (
          <span className="text-muted text-[22px]">To be announced</span>
        )}
      </ScreenFooter>
    </div>
  );
}
