"use client";

import { Pause, Play, Plus } from "lucide-react";
import { useState } from "react";
import { RingFace } from "@/components/stage/countdown-ring";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { turnAt } from "@/lib/battle/run";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { formatClock } from "@/lib/format";
import { setLiveState, useLiveState } from "@/lib/judge/live-state";
import { battles } from "@/lib/mock/judging";

const totals = [
  { seconds: 20, label: "20 s (preview)" },
  { seconds: 300, label: "5 min" },
  { seconds: 600, label: "10 min" },
];
const turns = [
  { seconds: 5, label: "5 s (preview)" },
  { seconds: 30, label: "30 s" },
  { seconds: 60, label: "1 min" },
];

/**
 * BAT-7: a timed rotation battle. Set the total time and the turn length, then start, pause,
 * resume or add time. Everyone counts down from the same end time, so screens agree.
 */
export function TimedPanel() {
  const live = useLiveState();
  const battle = battles[live.battleIndex % battles.length]!;
  const [total, setTotal] = useState(20);
  const [turn, setTurn] = useState(5);
  const counted = useCountdown(live.timerEndsAt);
  const started =
    live.screen === "timed" && (live.timerEndsAt !== null || live.timerPausedLeft !== null);
  const paused = live.timerPausedLeft !== null;
  const left = live.timerPausedLeft ?? counted ?? live.timerTotal;
  const shownTotal = started ? live.timerTotal : total;
  const now = started ? turnAt(live.timerTotal - left, live.turnSeconds) : null;

  function start() {
    setLiveState({
      screen: "timed",
      timerTotal: total,
      turnSeconds: turn,
      timerEndsAt: Date.now() + total * 1000,
      timerPausedLeft: null,
    });
  }

  function togglePause() {
    if (paused) {
      setLiveState({
        timerEndsAt: Date.now() + live.timerPausedLeft! * 1000,
        timerPausedLeft: null,
      });
    } else {
      setLiveState({ timerPausedLeft: counted ?? 0, timerEndsAt: null });
    }
  }

  function addTime(seconds: number) {
    if (paused) {
      setLiveState({
        timerPausedLeft: live.timerPausedLeft! + seconds,
        timerTotal: live.timerTotal + seconds,
      });
    } else if (live.timerEndsAt !== null) {
      setLiveState({
        timerEndsAt: live.timerEndsAt + seconds * 1000,
        timerTotal: live.timerTotal + seconds,
      });
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="rounded-card bg-surface flex flex-col items-center gap-3 border p-4">
        <p className="text-muted text-[11px] font-bold tracking-wider">
          {battle.a.name.toUpperCase()} VS {battle.b.name.toUpperCase()}
        </p>
        <RingFace left={left} total={shownTotal} className="relative size-36" />
        {now ? (
          <p role="status" className="text-[13px]">
            {paused ? (
              <b className="text-warning">Paused</b>
            ) : (
              <>
                Turn:{" "}
                <b className={now.side === "a" ? "text-side-a" : "text-side-b"}>
                  {battle[now.side].name}
                </b>{" "}
                · switch in {now.secondsToSwitch}s
              </>
            )}
          </p>
        ) : (
          <p className="text-muted text-[13px]">Set the times, then start. Judges see the clock.</p>
        )}
      </div>

      {!started && (
        <>
          <div>
            <p className="text-muted mb-1.5 text-xs font-medium">Total time</p>
            <div className="flex flex-wrap gap-2">
              {totals.map((t) => (
                <Chip
                  key={t.seconds}
                  selected={total === t.seconds}
                  onClick={() => setTotal(t.seconds)}
                >
                  {t.label}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="text-muted mb-1.5 text-xs font-medium">Turn length</p>
            <div className="flex flex-wrap gap-2">
              {turns.map((t) => (
                <Chip
                  key={t.seconds}
                  selected={turn === t.seconds}
                  onClick={() => setTurn(t.seconds)}
                >
                  {t.label}
                </Chip>
              ))}
            </div>
          </div>
          <Button block onClick={start}>
            <Play aria-hidden className="size-5" />
            Start {formatClock(total)} clock
          </Button>
        </>
      )}

      {started && (
        <div className="grid grid-cols-3 gap-2.5">
          <Button className="col-span-3" onClick={togglePause}>
            {paused ? (
              <Play aria-hidden className="size-5" />
            ) : (
              <Pause aria-hidden className="size-5" />
            )}
            {paused ? "Resume" : "Pause"}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => addTime(30)}>
            <Plus aria-hidden className="size-4" />
            30 s
          </Button>
          <Button variant="secondary" size="sm" onClick={() => addTime(60)}>
            <Plus aria-hidden className="size-4" />
            60 s
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setLiveState({ timerEndsAt: null, timerPausedLeft: null })}
          >
            Reset
          </Button>
        </div>
      )}
      <p className="text-muted text-xs">
        Each switch will play a sound and flash the battle screen once that screen is built. The
        judges&apos; vote opens when the clock reaches zero.
      </p>
    </div>
  );
}
