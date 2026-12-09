"use client";

import { Check, ListFilter, X } from "lucide-react";
import { useState } from "react";
import { RingFace } from "@/components/stage/countdown-ring";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { UndoBar } from "@/components/ui/undo-bar";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { placeAt } from "@/lib/judge/rank";
import { onStage, type AuditionQueue } from "@/lib/battle/queue";
import type { AuditionMethod } from "@/lib/judge/live-state";
import type { Artist } from "@/lib/mock/judging";
import { decisionLabel, toPoints, type MyDecision } from "@/lib/data/stage-rows";
import type { Outbox } from "@/lib/offline/outbox";
import { cn } from "@/lib/utils";
import { ScoreChips } from "./score-chips";

type Decision = { label: string; clientIds: string[] };
type Filter = "done" | "stage" | "remaining" | "absent";

const filters: { key: Filter; label: string }[] = [
  { key: "done", label: "Done" },
  { key: "stage", label: "On stage" },
  { key: "remaining", label: "Remaining" },
  { key: "absent", label: "Absent" },
];

/**
 * AUD-2 and AUD-3: the artist on stage with a timer, and a decision in one or two taps: pass or
 * fail, points, or a place in the judge's own running order. The next artist loads when the host
 * calls them.
 */
export function AuditionScreen({
  queue,
  endsAt,
  seconds,
  method,
  outbox,
  artists,
  stageId,
  mine = [],
}: {
  artists: readonly Artist[];
  /** The stage the decisions are for. */
  stageId: string;
  /** This judge's saved decisions, for example from before the phone was reloaded. */
  mine?: readonly MyDecision[];
  queue: AuditionQueue;
  endsAt: number | null;
  seconds: number;
  method: AuditionMethod;
  outbox: Outbox;
}) {
  const left = useCountdown(endsAt);
  const [decisions, setDecisions] = useState<Record<string, Decision>>(() =>
    Object.fromEntries(mine.map((m) => [m.entry_id, { label: decisionLabel(m), clientIds: [] }])),
  );
  const [ranked, setRanked] = useState<string[]>(() =>
    mine
      .filter((m) => m.rank_position !== null)
      .sort((a, b) => a.rank_position! - b.rank_position!)
      .map((m) => m.entry_id),
  );
  const [pointsBy, setPointsBy] = useState<Record<string, number>>({});
  const [list, setList] = useState(false);
  const [filter, setFilter] = useState<Filter>("done");
  /** The artist whose decision can still be undone. */
  const [pending, setPending] = useState<string | null>(null);

  const onStageId = onStage(queue);
  const artist = artists.find((a) => a.id === onStageId);
  const points = artist ? (pointsBy[artist.id] ?? null) : null;
  const counted = queue.order.filter((id) => queue.status[id] !== "absent");
  const doneCount = counted.filter((id) => queue.status[id] === "done").length;
  const decision = artist ? decisions[artist.id] : undefined;
  const locked = Boolean(decision) && pending !== artist?.id;

  function decide(label: string, payload: Record<string, unknown>) {
    if (!artist || decision) return;
    navigator.vibrate?.(15);
    const item = outbox.enqueue("audition", { stageId, entryId: artist.id, decision: payload });
    setDecisions((current) => ({
      ...current,
      [artist.id]: { label, clientIds: [item.clientId] },
    }));
    setPending(artist.id);
  }

  /**
   * Running rank: dropping an artist into the list moves the ones below, so each artist whose place
   * changed is sent again with the new place. All of it is taken back together by the undo bar.
   */
  function place(slot: number) {
    if (!artist || decision) return;
    navigator.vibrate?.(15);
    const next = placeAt(ranked, artist.id, slot);
    const clientIds: string[] = [];
    next.forEach((id, i) => {
      if (id === artist.id || ranked.indexOf(id) !== i) {
        const item = outbox.enqueue("audition", {
          stageId,
          entryId: id,
          decision: { rank_position: i + 1 },
        });
        clientIds.push(item.clientId);
      }
    });
    setRanked(next);
    setDecisions((current) => ({
      ...current,
      [artist.id]: { label: `Place ${slot + 1}`, clientIds },
    }));
    setPending(artist.id);
  }

  function undo() {
    if (!artist) return;
    const taken = decisions[artist.id];
    taken?.clientIds.forEach((id) => outbox.undo(id));
    setDecisions((current) => {
      const next = { ...current };
      delete next[artist.id];
      return next;
    });
    if (method === "rank") setRanked((current) => current.filter((id) => id !== artist.id));
    setPending(null);
  }

  const status = (id: string): Filter => {
    const now = queue.status[id];
    return now === "waiting" ? "remaining" : now === "stage" ? "stage" : (now ?? "remaining");
  };
  const shown = queue.order
    .filter((id) => status(id) === filter)
    .map((id) => artists.find((a) => a.id === id)!);

  const allList = (
    <Sheet open={list} onClose={() => setList(false)} title="All artists">
      <div className="mb-3 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Chip key={f.key} selected={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label}
          </Chip>
        ))}
      </div>
      {shown.length ? (
        <ul className="divide-y">
          {shown.map((a) => (
            <li key={a.id} className="flex min-h-12 items-center gap-3 py-1.5 text-[13px]">
              <span className="flex-1 font-semibold">{a.name}</span>
              <span className="text-muted">{a.note}</span>
              {decisions[a.id] && (
                <span className="text-accent font-semibold">{decisions[a.id]!.label}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted py-4 text-center text-[13px]">Nobody here yet.</p>
      )}
    </Sheet>
  );

  if (!artist) {
    const waiting = counted.some((id) => queue.status[id] === "waiting");
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        {waiting ? (
          <>
            <span
              aria-hidden
              className="border-accent size-16 rounded-full border-4 border-dashed motion-safe:animate-spin motion-safe:[animation-duration:6s]"
            />
            <h2 className="display-title text-4xl">Waiting for the next artist</h2>
            <p className="text-muted max-w-64 text-[13px]">
              This screen changes by itself when the host calls them.
            </p>
          </>
        ) : (
          <>
            <Check aria-hidden className="text-success size-14" />
            <h2 className="display-title text-5xl">Auditions done</h2>
            <p className="text-muted max-w-64 text-[13px]">Your decisions are saved. Thank you.</p>
          </>
        )}
        <Button variant="secondary" size="sm" onClick={() => setList(true)}>
          <ListFilter aria-hidden className="size-4.5" />
          All artists
        </Button>
        {allList}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3.5">
      <div className="flex items-center gap-3">
        <Avatar name={artist.name} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-muted text-[11px] font-bold tracking-wider">
            ON STAGE · {doneCount + 1} OF {counted.length}
          </p>
          <p className="display-title text-3xl">{artist.name}</p>
          <p className="text-muted text-xs">{artist.note}</p>
        </div>
        <RingFace left={left ?? seconds} total={seconds} className="relative size-20 shrink-0" />
      </div>

      {method === "pass_fail" && (
        <div className="grid flex-1 grid-cols-2 gap-2.5">
          {(
            [
              ["pass", "PASS", Check, "border-success text-success"],
              ["fail", "FAIL", X, "border-danger text-danger"],
            ] as const
          ).map(([value, text, Icon, tone]) => (
            <button
              key={value}
              type="button"
              disabled={Boolean(decision)}
              aria-pressed={decision?.label === text}
              onClick={() => decide(text, { decision: value })}
              className={cn(
                "rounded-card bg-surface flex min-h-56 touch-manipulation flex-col items-center justify-center gap-2 border-2",
                "display-title text-4xl transition-transform duration-75 enabled:active:scale-[0.98]",
                tone,
                decision && decision.label !== text && "opacity-35",
                decision?.label === text && "bg-surface-raised",
              )}
            >
              <Icon aria-hidden className="size-12" />
              {text}
            </button>
          ))}
        </div>
      )}

      {method === "points" && (
        <div className="flex flex-1 flex-col gap-3">
          <ScoreChips
            label="Points"
            value={points}
            disabled={Boolean(decision)}
            onPick={(value) => setPointsBy((current) => ({ ...current, [artist.id]: value }))}
          />
          <Button
            block
            className="mt-auto"
            disabled={points === null || Boolean(decision)}
            onClick={() =>
              points !== null && decide(`${points} points`, { points: toPoints(points) })
            }
          >
            {points === null ? "Pick a score" : `Submit ${points} points`}
          </Button>
        </div>
      )}

      {method === "rank" && (
        <div className="flex flex-1 flex-col gap-1.5">
          <p className="text-muted text-[13px]">
            Tap where {artist.name} goes in your list. Place 1 is your favourite.
          </p>
          {Array.from({ length: ranked.length + 1 }, (_, slot) => {
            const above = ranked[slot - 1];
            const name = (id: string) => artists.find((a) => a.id === id)?.name;
            return (
              <div key={slot} className="flex flex-col gap-1.5">
                {above && (
                  <p className="rounded-control bg-surface flex min-h-11 items-center gap-3 border px-3.5 text-[13px]">
                    <span className="display-name text-accent w-6">{slot}</span>
                    {name(above)}
                  </p>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={Boolean(decision)}
                  onClick={() => place(slot)}
                  className="border-dashed"
                >
                  Place {slot + 1} here
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <Button variant="secondary" block onClick={() => setList(true)}>
        <ListFilter aria-hidden className="size-4.5" />
        All artists
      </Button>

      {decision && !locked && (
        <UndoBar
          placement="bottom"
          message={`Saved: ${decision.label} for ${artist.name}`}
          onUndo={undo}
          onDone={() => setPending(null)}
        />
      )}
      {decision && locked && (
        <p role="status" className="text-muted text-center text-[13px]">
          Saved: <b className="text-foreground">{decision.label}</b>. The next artist loads when the
          host calls them.
        </p>
      )}

      {allList}
    </div>
  );
}
