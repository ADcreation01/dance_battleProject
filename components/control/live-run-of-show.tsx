"use client";

import { Pause, Play, SkipForward, UserX, Zap } from "lucide-react";
import Link from "next/link";
import { RingFace } from "@/components/stage/countdown-ring";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { canStart, describeRound, standings, type ControlBattle } from "@/lib/data/control-rows";
import { useControlLive, type ControlActions, type ControlData } from "@/lib/data/control-live";
import { ROUND_SECONDS } from "@/lib/battle/round-clock";
import { formatClock } from "@/lib/format";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { cn } from "@/lib/utils";
import { StagePanel } from "./live-stage-panel";

const modes = [
  { key: "battle", label: "Battle" },
  { key: "timed", label: "Timed battle" },
  { key: "audition", label: "Audition" },
  { key: "score", label: "Solo stage" },
  { key: "results", label: "Bracket" },
  { key: "waiting", label: "Break" },
] as const;

/**
 * LIVE-1 on the database: pick the battle, run its rounds, and every judge phone follows.
 * Votes reveal by themselves once every judge has voted; "Reveal now" is for a judge who left.
 */
export function LiveRunOfShow({ eventId }: { eventId: string }) {
  const { state, actions, error } = useControlLive(eventId);

  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <h1 className="display-title text-3xl">Run of show</h1>
        <p className="text-muted text-xs">What you pick shows on every judge phone.</p>
      </div>

      {error && (
        <p role="alert" className="text-danger rounded-control bg-surface border p-3 text-[13px]">
          {error}
        </p>
      )}
      {state.status === "loading" && (
        <p role="status" className="text-muted text-[13px]">
          Loading the show…
        </p>
      )}
      {state.status === "error" && (
        <p role="alert" className="text-muted text-[13px]">
          Cannot reach the show. Check your connection; this page keeps trying.
        </p>
      )}
      {state.status === "ready" && <Show eventId={eventId} data={state.data} actions={actions} />}
    </div>
  );
}

function Show({
  eventId,
  data,
  actions,
}: {
  eventId: string;
  data: ControlData;
  actions: ControlActions;
}) {
  const current = data.queue.find((b) => b.id === data.currentId) ?? null;
  const upNext = data.queue.filter((b) => b.status === "pending");
  const done = data.queue.filter((b) => b.status === "decided");
  const timed = data.screen === "timed";

  return (
    <>
      <div
        role="group"
        aria-label="What is on"
        className="-mx-4.5 flex gap-2 overflow-x-auto px-4.5"
      >
        {modes.map((mode) => (
          <Chip
            key={mode.key}
            selected={data.screen === mode.key}
            disabled={actions.busy}
            onClick={() => void actions.setScreen(mode.key)}
          >
            {mode.label}
          </Chip>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-3">
          {data.screen === "audition" || data.screen === "score" ? (
            <StagePanel
              mode={data.screen}
              data={data}
              actions={actions}
              endsAt={data.timerEndsAt}
            />
          ) : current ? (
            <>
              <BattleCard battle={current} data={data} />
              {current.status === "live" && (timed || data.screen === "battle") && (
                <Clock
                  data={data}
                  actions={actions}
                  screen={timed ? "timed" : "battle"}
                  total={timed ? data.timerTotal : ROUND_SECONDS}
                />
              )}
              <BattleActions battle={current} data={data} actions={actions} />
            </>
          ) : (
            <p className="rounded-card bg-surface border p-4 text-[13px]">
              No battle is on. Pick one from the list to start it.
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-4 lg:mt-0">
          <section aria-label="Up next">
            <h2 className="text-muted mb-1.5 text-[13px] font-semibold">Up next</h2>
            {upNext.length === 0 ? (
              <p className="text-muted text-xs">
                No battles waiting.{" "}
                <Link
                  href={`/organizer/events/${eventId}/setup`}
                  className="text-foreground underline"
                >
                  Seed a bracket in the event setup.
                </Link>
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {upNext.map((battle) => (
                  <li
                    key={battle.id}
                    className="rounded-control bg-surface flex items-center gap-2 border pl-3"
                  >
                    <span className="min-w-0 flex-1 py-2">
                      <span className="text-muted block truncate text-[11px]">{battle.label}</span>
                      <span className="block truncate text-[13px] font-semibold">
                        {battle.title}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mr-1.5"
                      disabled={!canStart(battle) || actions.busy}
                      onClick={() => void actions.start(battle.id, timed ? "timed" : "battle")}
                    >
                      Start
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {done.length > 0 && (
            <section aria-label="Finished">
              <h2 className="text-muted mb-1.5 text-[13px] font-semibold">Finished</h2>
              <ul className="rounded-control bg-surface divide-y border">
                {done.map((battle) => (
                  <li key={battle.id} className="flex min-h-11 items-center gap-2 px-3 text-[13px]">
                    <span className="min-w-0 flex-1 truncate">{battle.title}</span>
                    <span className="text-muted text-xs">
                      {battle.winnerId === battle.a.id ? battle.a.name : battle.b.name}
                      {battle.walkover ? " (W/O)" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function BattleCard({ battle, data }: { battle: ControlBattle; data: ControlData }) {
  const wins = standings(data.rounds);
  const winner =
    battle.status === "decided" ? (battle.winnerId === battle.a.id ? battle.a : battle.b) : null;
  const progress = data.progress;

  return (
    <div className="rounded-card from-primary-deep to-surface border bg-gradient-to-br p-3.5">
      <p className="text-muted text-[11px] font-bold tracking-wider">
        {battle.label.toUpperCase()}
        {battle.status === "live" ? ` · ROUND ${battle.round} OF ${battle.rounds}` : ""}
      </p>
      <div className="my-3 flex items-center justify-between gap-2">
        <Avatar name={battle.a.name} ring="a" />
        <p className="display-title text-side-a min-w-0 truncate text-2xl">{battle.a.name}</p>
        <p className="display-title text-3xl" aria-label="Rounds won">
          {wins.a} – {wins.b}
        </p>
        <p className="display-title text-side-b min-w-0 truncate text-2xl">{battle.b.name}</p>
        <Avatar name={battle.b.name} ring="b" />
      </div>
      <p className="text-muted text-xs" aria-live="polite">
        {winner
          ? `${winner.name} wins the battle${battle.walkover ? " by walkover" : ""}.`
          : battle.status === "pending"
            ? "Not started."
            : battle.revealed
              ? "Round closed. The votes are showing."
              : progress
                ? `${progress.votesIn} of ${progress.judges} judges have voted. Votes stay hidden until all are in.`
                : "Waiting for votes."}
      </p>
      {data.rounds.length > 0 && (
        <ul className="mt-2 flex flex-col gap-0.5 text-xs">
          {data.rounds.map((round) => (
            <li key={round.round}>{describeRound(round, battle)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

const big =
  "rounded-control flex h-19 touch-manipulation flex-col items-center justify-center gap-1 text-[15px] font-bold transition-transform duration-75 active:scale-[0.97] disabled:opacity-35";

function BattleActions({
  battle,
  data,
  actions,
}: {
  battle: ControlBattle;
  data: ControlData;
  actions: ControlActions;
}) {
  if (battle.status === "pending") return null;
  const ids = { a: battle.a.id, b: battle.b.id };

  return (
    <div className="flex flex-col gap-2.5">
      {battle.status === "live" &&
        (battle.revealed ? (
          <button
            type="button"
            className={cn(big, "bg-primary text-primary-foreground")}
            disabled={actions.busy}
            onClick={() => void actions.nextRound()}
          >
            <SkipForward aria-hidden className="size-5.5" />
            NEXT ROUND
          </button>
        ) : (
          <button
            type="button"
            className={cn(big, "bg-surface-raised border")}
            disabled={actions.busy}
            onClick={() => void actions.closeRound()}
          >
            <Zap aria-hidden className="size-5.5" />
            REVEAL NOW
            <span className="text-muted text-[11px] font-medium">
              {data.progress ? `${data.progress.votesIn} of ${data.progress.judges} in` : ""}
            </span>
          </button>
        ))}
      {battle.status === "decided" && (
        <Button block onClick={() => void actions.setScreen("waiting")} disabled={actions.busy}>
          Back to break
        </Button>
      )}
      {battle.status === "live" && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            {(["a", "b"] as const).map((side) => (
              <Button
                key={side}
                variant="secondary"
                size="sm"
                disabled={!ids[side] || actions.busy}
                onClick={() => ids[side] && void actions.decide(ids[side])}
              >
                {battle[side].name} wins
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {(["a", "b"] as const).map((side) => (
              <Button
                key={side}
                variant="secondary"
                size="sm"
                className="text-danger"
                disabled={!ids[side] || actions.busy}
                onClick={() => ids[side] && void actions.noShow(ids[side])}
              >
                <UserX aria-hidden className="size-4" />
                {battle[side].name} no-show
              </Button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Clock({
  data,
  actions,
  screen,
  total,
}: {
  data: ControlData;
  actions: ControlActions;
  /** "timed" for a timed battle, "battle" for the round of a bracket battle. */
  screen: "timed" | "battle";
  total: number;
}) {
  const counted = useCountdown(data.timerEndsAt);
  const paused = data.timerPausedLeft !== null;
  const started = data.timerEndsAt !== null || paused;
  const left = data.timerPausedLeft ?? counted ?? total;

  return (
    <div className="rounded-card bg-surface flex flex-col items-center gap-3 border p-4">
      <RingFace left={left} total={total} className="relative size-36" />
      <p role="status" className="text-[13px]">
        {!started ? (
          <span className="text-muted">
            {screen === "timed"
              ? "Judges see the clock. Their vote opens at zero."
              : "The big screen shows the round clock. Judges can vote any time."}
          </span>
        ) : paused ? (
          <b className="text-warning">Paused at {formatClock(left)}</b>
        ) : (
          <>Running · {formatClock(left)} left</>
        )}
      </p>
      {!started ? (
        <Button
          block
          disabled={actions.busy}
          onClick={() => void actions.startClock(total, screen)}
        >
          <Play aria-hidden className="size-5" />
          Start {formatClock(total)} clock
        </Button>
      ) : (
        <div className="grid w-full grid-cols-2 gap-2.5">
          <Button
            disabled={actions.busy}
            onClick={() => void (paused ? actions.resumeClock(left) : actions.pauseClock(left))}
          >
            {paused ? (
              <Play aria-hidden className="size-5" />
            ) : (
              <Pause aria-hidden className="size-5" />
            )}
            {paused ? "Resume" : "Pause"}
          </Button>
          <Button
            variant="secondary"
            disabled={actions.busy}
            onClick={() => void actions.resetClock()}
          >
            Reset
          </Button>
        </div>
      )}
    </div>
  );
}
