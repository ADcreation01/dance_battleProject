"use client";

import { Check, Clock, Pause, SkipForward, Timer, UserX, Zap, Square } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ROUND_SECONDS } from "@/lib/battle/round-clock";
import { battleWinner, tallyRound, type Vote } from "@/lib/battle/run";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { formatClock } from "@/lib/format";
import { setLiveState, useLiveState } from "@/lib/judge/live-state";
import { battles } from "@/lib/mock/judging";
import { judgesOnline } from "@/lib/mock/organizer";
import { cn } from "@/lib/utils";

/** What the three sample judges vote in each round, so the reveal can be walked through. */
const sampleVotes: Vote[][] = [
  ["a", "b", "a"],
  ["b", "b", "a"],
  ["a", "a", "b"],
  ["b", "a", "b"],
];

/**
 * LIVE-1, BAT-3, BAT-5: start the timer, wait for every judge, reveal, move to the next round,
 * end the battle or mark a no-show. Judge phones follow what is set here.
 */
export function BattlePanel() {
  const live = useLiveState();
  const battle = battles[live.battleIndex % battles.length]!;
  const [lumenIn, setLumenIn] = useState(false);
  const counted = useCountdown(live.timerEndsAt);
  const clock = live.timerPausedLeft ?? counted ?? ROUND_SECONDS;
  const running = live.timerEndsAt !== null && live.timerPausedLeft === null;

  const votes = sampleVotes[(live.round - 1) % sampleVotes.length]!;
  const results = live.results;
  const revealed = live.revealed?.round === live.round;
  const wins = (side: "a" | "b") => results.filter((r) => r === side).length;
  const winner = battleWinner(results, battle.rounds);
  const inCount = judgesOnline.filter((j) => j.voted).length + (lumenIn ? 1 : 0);
  const allIn = lumenIn;

  function toggleTimer() {
    if (running) {
      setLiveState({ timerPausedLeft: counted ?? 0, timerEndsAt: null });
    } else {
      const left = live.timerPausedLeft ?? ROUND_SECONDS;
      setLiveState({
        timerTotal: ROUND_SECONDS,
        timerEndsAt: Date.now() + left * 1000,
        timerPausedLeft: null,
      });
    }
  }

  function reveal() {
    const result = tallyRound(votes);
    setLiveState({
      results: [...live.results, result],
      revealed: { round: live.round, votes, at: Date.now() },
    });
    const name = result === "tie" ? null : battle[result].name;
    const a = votes.filter((v) => v === "a").length;
    const b = votes.filter((v) => v === "b").length;
    toast(
      name
        ? `${name} takes round ${live.round} (${Math.max(a, b)}–${Math.min(a, b)})`
        : "Judges tied: run an extension round",
    );
  }

  function nextRound() {
    setLiveState({
      round: live.round + 1,
      timerEndsAt: null,
      timerPausedLeft: null,
      revealed: null,
    });
    setLumenIn(false);
  }

  function startNextBattle(message: string) {
    toast(message);
    setLiveState({
      screen: "waiting",
      battleIndex: live.battleIndex + 1,
      round: 1,
      timerEndsAt: null,
      timerPausedLeft: null,
      revealed: null,
      results: [],
    });
    setLumenIn(false);
  }

  const bigButton =
    "rounded-control flex h-19 touch-manipulation flex-col items-center justify-center gap-1 font-bold text-[15px] transition-transform duration-75 active:scale-[0.97] disabled:opacity-35";

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-card from-primary-deep to-surface border bg-gradient-to-br p-4">
        <div className="text-muted flex items-center justify-between text-[11px] font-bold tracking-wider">
          <span>
            {battle.label.split(" · ").slice(-1)[0]?.toUpperCase()} · ROUND {live.round} OF{" "}
            {battle.rounds}
          </span>
          <span className="text-accent flex items-center gap-1 text-[13px]" role="timer">
            <Timer aria-hidden className="size-3.5" />
            {formatClock(clock)}
          </span>
        </div>
        <div className="my-3 flex items-center justify-between gap-2">
          <Avatar name={battle.a.name} ring="a" />
          <p className="display-title text-side-a text-2xl">{battle.a.name}</p>
          <p className="display-title text-3xl" aria-label="Score">
            {wins("a")} – {wins("b")}
          </p>
          <p className="display-title text-side-b text-2xl">{battle.b.name}</p>
          <Avatar name={battle.b.name} ring="b" />
        </div>
        <ul className="flex flex-wrap gap-1.5" aria-label="Judges">
          {judgesOnline.map((judge) => {
            const voted = judge.voted || (judge.name === "Lumen" && lumenIn);
            const chip = cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold",
              voted ? "border-success text-success" : "text-warning",
            );
            const icon = voted ? (
              <Check aria-hidden className="size-3.5" />
            ) : (
              <Clock aria-hidden className="size-3.5" />
            );
            return (
              <li key={judge.name}>
                {judge.name === "Lumen" && !revealed ? (
                  <button
                    type="button"
                    onClick={() => setLumenIn(true)}
                    disabled={lumenIn}
                    className={chip}
                  >
                    {icon}
                    {judge.name}
                  </button>
                ) : (
                  <span className={chip}>
                    {icon}
                    {judge.name}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-muted mt-2 text-xs" aria-live="polite">
          {revealed
            ? winner
              ? `${battle[winner].name} wins the battle ${wins("a")}–${wins("b")}.`
              : "Votes are revealed on every screen."
            : allIn
              ? `All ${inCount} votes are in. Reveal them on every screen.`
              : `Votes stay hidden until all 3 are in. Preview: tap Lumen to add the last vote.`}
        </p>
      </div>

      {live.screen === "waiting" ? (
        <Button block onClick={() => setLiveState({ screen: "battle" })}>
          <Zap aria-hidden className="size-5" />
          Start {battle.a.name} vs {battle.b.name}
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={toggleTimer}
            className={cn(
              bigButton,
              running ? "bg-surface-raised border" : "bg-primary text-primary-foreground",
            )}
          >
            {running ? (
              <Pause aria-hidden className="size-5.5" />
            ) : (
              <Timer aria-hidden className="size-5.5" />
            )}
            {running
              ? "PAUSE TIMER"
              : live.timerPausedLeft !== null
                ? "RESUME TIMER"
                : "START TIMER"}
          </button>
          {revealed ? (
            <button
              type="button"
              onClick={
                winner
                  ? () =>
                      startNextBattle(`Battle ended. ${battle[winner].name} goes to the bracket`)
                  : nextRound
              }
              className={cn(bigButton, "bg-surface-raised border")}
            >
              <SkipForward aria-hidden className="size-5.5" />
              {winner ? "NEXT BATTLE" : "NEXT ROUND"}
            </button>
          ) : (
            <button
              type="button"
              onClick={reveal}
              disabled={!allIn}
              className={cn(bigButton, "bg-surface-raised border")}
            >
              <Zap aria-hidden className="size-5.5" />
              REVEAL VOTES
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            startNextBattle(`Battle ended. ${battle[winner ?? "a"].name} goes to the bracket`)
          }
        >
          <Square aria-hidden className="size-4" />
          End battle
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="text-danger"
          onClick={() => startNextBattle(`Marked no-show. ${battle.b.name} advances (W/O)`)}
        >
          <UserX aria-hidden className="size-4" />
          No-show
        </Button>
      </div>
    </div>
  );
}
