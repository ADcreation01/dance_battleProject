"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RingFace } from "@/components/stage/countdown-ring";
import { Avatar } from "@/components/ui/avatar";
import { LiveBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/ui/states";
import type { ScreenData } from "@/lib/data/screen-rows";
import { usePolled } from "@/lib/hooks/use-polled";
import { cn } from "@/lib/utils";

type Props = {
  eventId: string;
  eventName: string;
  eventSlug: string;
  /** The event is running, so a quiet stage means "next battle soon", not "not started". */
  running: boolean;
  /** Shown when nothing is on and the event is not running. */
  idleTitle: string;
  idleNote: string;
  idleAction: string;
  initial: ScreenData;
  flowHref: string;
};

function Dancer({ name, side }: { name: string; side: "a" | "b" }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
      <Avatar name={name} ring={side} size="lg" />
      <span className={cn("display-title text-lg", side === "a" ? "text-side-a" : "text-side-b")}>
        {name}
      </span>
    </div>
  );
}

const pip = { a: "bg-side-a", b: "bg-side-b", tie: "bg-gold" } as const;

/** Seconds left on a timed battle's clock, counted here between refreshes. */
function useSecondsLeft(endsAt: number | null, pausedLeft: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [endsAt]);
  if (endsAt !== null) return Math.max(0, Math.ceil((endsAt - now) / 1000));
  return pausedLeft;
}

/** SHR-2: the current battle, round, up next and the judges' reveal, refreshed every 5 seconds. */
export function LiveBattleView(props: Props) {
  const data = usePolled<ScreenData>(`/api/live/${props.eventId}`, props.initial);
  const { view, results, revealed, winner, upNext } = data;
  const battle = view.battle;
  const timed = view.screen === "timed";
  const left = useSecondsLeft(timed ? view.timerEndsAt : null, timed ? view.timerPausedLeft : null);

  if (!battle) {
    return (
      <EmptyState
        title={props.running ? "Nothing on stage right now" : props.idleTitle}
        action={
          <Link href={`/event/${props.eventSlug}`} className={buttonClass()}>
            {props.idleAction}
          </Link>
        }
      >
        {props.running ? "The next battle appears here as soon as it starts." : props.idleNote}
      </EmptyState>
    );
  }

  const a = revealed?.filter((r) => r.vote === "a").length ?? 0;
  const b = revealed?.filter((r) => r.vote === "b").length ?? 0;
  const names = { a: battle.a.name, b: battle.b.name, tie: "Tie" };
  const summary =
    revealed && revealed.length > 0
      ? a === b
        ? `Round ${view.round} is level (${a}–${b})`
        : `${a > b ? battle.a.name : battle.b.name} takes round ${view.round} (${Math.max(a, b)}–${Math.min(a, b)})`
      : null;

  return (
    <>
      <p className="flex items-center gap-2 text-[13px] font-semibold">
        <LiveBadge />
        <span className="flex min-h-11 items-center">{battle.label}</span>
      </p>
      <h1 className="sr-only">{props.eventName} live battle</h1>

      <div className="rounded-card bg-surface stage-glow border p-4">
        <p className="display-name text-muted text-center text-xs tracking-widest">
          Round {Math.min(view.round, battle.rounds)} of {battle.rounds}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Dancer name={battle.a.name} side="a" />
          {timed && left !== null ? (
            <RingFace left={left} total={view.timerTotal} />
          ) : (
            <span className="display-title text-muted text-2xl" aria-hidden>
              VS
            </span>
          )}
          <Dancer name={battle.b.name} side="b" />
        </div>
        <div aria-hidden className="mt-3 flex justify-center gap-1.5">
          {Array.from({ length: Math.max(battle.rounds, results.length) }, (_, index) => {
            const done = results[index];
            return (
              <span
                key={index}
                className={cn(
                  "h-1.5 w-6 rounded-full",
                  done
                    ? pip[done]
                    : index === results.length
                      ? "bg-foreground"
                      : "bg-surface-raised",
                )}
              />
            );
          })}
        </div>
      </div>

      {winner && (
        <p
          role="status"
          className="rounded-card bg-primary text-primary-foreground px-3.5 py-3 text-center font-semibold"
        >
          {winner} wins
        </p>
      )}

      {revealed && revealed.length > 0 && (
        <Section title={`Round ${view.round} votes`} className="mt-5">
          <ul className="grid grid-cols-3 gap-2">
            {revealed.map((vote) => (
              <li
                key={vote.name}
                className={cn(
                  "rounded-card bg-surface border p-2.5 text-center",
                  vote.vote === "a" && "border-side-a",
                  vote.vote === "b" && "border-side-b",
                )}
              >
                <span className="text-muted block text-xs">{vote.name}</span>
                <span
                  className={cn(
                    "display-name block text-base",
                    vote.vote === "a" && "text-side-a",
                    vote.vote === "b" && "text-side-b",
                  )}
                >
                  {names[vote.vote]}
                </span>
              </li>
            ))}
          </ul>
          {summary && <p className="rounded-card bg-surface mt-2 border px-3.5 py-3">{summary}</p>}
        </Section>
      )}

      {upNext && (
        <Section title="Up next" className="mt-3">
          <ul className="flex flex-col gap-2">
            <li>
              <LinkRow href={props.flowHref} title={upNext.title} note={upNext.note} />
            </li>
          </ul>
        </Section>
      )}
    </>
  );
}
