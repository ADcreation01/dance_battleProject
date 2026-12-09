"use client";

import { RingFace } from "@/components/stage/countdown-ring";
import { Avatar } from "@/components/ui/avatar";
import { turnAt } from "@/lib/battle/run";
import { useCountdown } from "@/lib/hooks/use-countdown";
import type { Battle } from "@/lib/mock/judging";
import type { Outbox } from "@/lib/offline/outbox";
import { cn } from "@/lib/utils";
import { BattleVote } from "./battle-vote";

/**
 * BAT-7: while the clock runs the judge watches. The vote opens when it ends. Whose turn it is
 * follows from the end time, so every screen agrees without a message per switch.
 */
export function TimedBattle({
  battle,
  endsAt,
  pausedLeft,
  total,
  turnSeconds,
  outbox,
  round,
}: {
  battle: Battle;
  endsAt: number | null;
  /** Seconds left while the host has the clock paused. */
  pausedLeft: number | null;
  total: number;
  turnSeconds: number;
  outbox: Outbox;
  /** The round the server takes votes for. The preview has no server and uses 1. */
  round?: number;
}) {
  const counted = useCountdown(endsAt);
  const left = pausedLeft ?? counted;

  if (left === 0) {
    return (
      <BattleVote
        battle={round ? battle : { ...battle, id: `${battle.id}-timed` }}
        round={round ?? 1}
        rounds={round ?? 1}
        outbox={outbox}
      />
    );
  }

  const elapsed = left === null ? 0 : total - left;
  const { side: turn, secondsToSwitch: turnLeft } = turnAt(elapsed, turnSeconds);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <p className="text-muted text-xs font-semibold tracking-wider">
        TIMED BATTLE · VOTE OPENS WHEN THE CLOCK ENDS
      </p>
      <RingFace left={left ?? total} total={total} className="relative size-40" />
      {left === null ? (
        <p className="text-muted text-[13px]">Waiting for the host to start the clock.</p>
      ) : pausedLeft !== null ? (
        <p role="status" className="text-warning text-[13px] font-semibold">
          Paused by the host
        </p>
      ) : (
        <p role="status" className="text-[13px]">
          Turn: <b className={turn === "a" ? "text-side-a" : "text-side-b"}>{battle[turn].name}</b>{" "}
          · switch in {turnLeft}s
        </p>
      )}
      <div className="flex w-full items-center justify-around">
        {(["a", "b"] as const).map((side) => (
          <div
            key={side}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-xl border-2 border-transparent px-4 py-3",
              left !== null && turn === side && (side === "a" ? "border-side-a" : "border-side-b"),
            )}
          >
            <Avatar name={battle[side].name} size="lg" ring={side} />
            <span
              className={cn("display-name text-lg", side === "a" ? "text-side-a" : "text-side-b")}
            >
              {battle[side].name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
