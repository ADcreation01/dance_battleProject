"use client";

import { ArrowRight, Check, Circle, CircleDot, Flag, UserX } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/badge";
import { UndoBar } from "@/components/ui/undo-bar";
import { useMcLive, type McData } from "@/lib/data/mc-live";
import { formatClock } from "@/lib/format";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { hasSupabase } from "@/lib/supabase/env";
import {
  absences,
  buildRun,
  nextMove,
  type McStep,
  type RunRow,
  type RunSection,
} from "@/lib/mc/run";
import { cn } from "@/lib/utils";

/**
 * LIVE-5: the MC's page. The whole run of show in order, what is on now, and one big button that
 * finishes the current item and puts the next one on. The button waits 3 seconds with an undo bar
 * instead of asking "are you sure?".
 */
export function McPage({ eventId }: { eventId: string }) {
  if (!hasSupabase) {
    return (
      <p className="text-muted rounded-card bg-surface border p-4 text-[13px]">
        The MC page runs on the live database. Start the app with the database to use it.
      </p>
    );
  }
  return <LiveMc eventId={eventId} />;
}

function LiveMc({ eventId }: { eventId: string }) {
  const { state, busy, error, perform } = useMcLive(eventId);
  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <h1 className="display-title text-3xl">MC</h1>
        <p className="text-muted text-xs">The whole show in order. One button runs it.</p>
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
      {state.status === "ready" && <Show data={state.data} busy={busy} perform={perform} />}
    </div>
  );
}

type Pending = { message: string; steps: readonly McStep[] };

function Show({
  data,
  busy,
  perform,
}: {
  data: McData;
  busy: boolean;
  perform: (steps: readonly McStep[]) => Promise<void>;
}) {
  const { input } = data;
  const run = useMemo(() => buildRun(input), [input]);
  const move = useMemo(() => nextMove(input), [input]);
  const missing = useMemo(() => absences(input), [input]);
  const [pending, setPending] = useState<Pending | null>(null);
  const left = useCountdown(data.timerEndsAt);
  const locked = busy || pending !== null;

  const now = run.find((s) => s.status === "now") ?? null;
  const nowRow = now?.rows.find((r) => r.status === "now") ?? null;
  const next = run
    .flatMap((s) => s.rows.map((r) => ({ s, r })))
    .find(({ r }) => r.status === "next");

  function start(message: string, steps: readonly McStep[]) {
    navigator.vibrate?.(15);
    setPending({ message, steps });
  }

  if (run.length === 0) {
    return (
      <p className="text-muted rounded-card bg-surface border p-4 text-[13px]">
        Nothing is on the run of show yet. Add the categories in the event setup.
      </p>
    );
  }

  const clock =
    left !== null
      ? formatClock(left)
      : data.timerPausedLeft !== null
        ? formatClock(data.timerPausedLeft)
        : null;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
      <div className="flex min-w-0 flex-col gap-3">
        <section
          aria-label="On now"
          className="rounded-card from-primary-deep to-surface border bg-gradient-to-br p-3.5"
        >
          <p className="text-muted text-[11px] font-bold tracking-wider">
            {now ? `ON NOW · ${now.title.toUpperCase()}` : "ON NOW"}
          </p>
          <p className="display-title mt-1 text-3xl break-words" aria-live="polite">
            {nowRow ? nowRow.title : now ? "Between items" : "Nothing yet"}
          </p>
          <p className="text-muted mt-0.5 text-[13px]" aria-live="polite">
            {nowRow
              ? nowRow.detail
              : now
                ? "Open and waiting for the next one."
                : "The show has not started."}
            {clock && <span className="text-foreground ml-2 font-mono">{clock}</span>}
          </p>
          {next && (
            <p className="mt-2 flex items-center gap-1.5 border-t pt-2 text-[13px]">
              <ArrowRight aria-hidden className="text-accent size-4 shrink-0" />
              <span className="text-muted">Next:</span>
              <span className="min-w-0 truncate font-semibold">{next.r.title}</span>
            </p>
          )}
        </section>

        <ol aria-label="Run of show" className="flex flex-col gap-2.5">
          {run.map((section) => (
            <Section key={section.stageId} section={section} />
          ))}
        </ol>
      </div>

      <div className="sticky bottom-[calc(var(--team-tabs,0rem)+0.75rem)] mt-3 lg:top-4 lg:bottom-auto">
        <div className="rounded-card bg-surface-raised flex flex-col gap-2.5 border p-3 shadow-lg">
          {move.kind === "pick" ? (
            <>
              <p className="text-[13px] font-semibold">{move.label}</p>
              <p className="text-muted text-xs">{move.hint}</p>
              <div className="grid grid-cols-2 gap-2">
                {move.sides.map((side) => (
                  <Button
                    key={side.id ?? side.name}
                    variant="secondary"
                    disabled={locked || side.id === null}
                    onClick={() =>
                      start(`${side.name} goes through`, [
                        { rpc: "decide_battle", battle: move.battle, winner: side.id ?? "" },
                      ])
                    }
                  >
                    {side.name}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <>
              <Button
                block
                className="h-16 text-lg"
                disabled={locked || move.kind === "wait" || move.kind === "end"}
                onClick={() => move.kind === "go" && start(move.label, move.steps)}
              >
                {move.kind === "end" ? (
                  <Flag aria-hidden className="size-5" />
                ) : (
                  <ArrowRight aria-hidden className="size-5" />
                )}
                {move.kind === "go" ? `Complete and go next` : move.label}
              </Button>
              <p className="text-muted text-center text-xs" aria-live="polite">
                {move.kind === "go" ? `${move.label}. ${move.hint}` : move.hint}
              </p>
              {move.kind === "wait" && move.reveal && (
                <Button
                  variant="secondary"
                  size="sm"
                  block
                  disabled={locked}
                  onClick={() => start("Showing the votes that are in", move.reveal ?? [])}
                >
                  Show the votes that are in
                </Button>
              )}
            </>
          )}

          {missing.length > 0 && (
            <details className="border-t pt-1">
              <summary className="text-muted flex min-h-11 cursor-pointer list-none items-center text-[13px] font-semibold">
                Someone missing?
              </summary>
              <div className="flex flex-wrap gap-2 pb-1">
                {missing.map((m) => (
                  <Button
                    key={m.label}
                    variant="danger"
                    size="sm"
                    disabled={locked}
                    onClick={() => start(m.label, m.steps)}
                  >
                    <UserX aria-hidden className="size-4" />
                    {m.label}
                  </Button>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>

      {pending && (
        <UndoBar
          message={pending.message}
          onUndo={() => setPending(null)}
          onDone={() => {
            const steps = pending.steps;
            setPending(null);
            void perform(steps);
          }}
        />
      )}
    </div>
  );
}

const sectionTone: Record<
  RunSection["status"],
  { label: string; tone: "success" | "danger" | "warning" | "neutral" }
> = {
  done: { label: "Done", tone: "success" },
  now: { label: "On now", tone: "danger" },
  next: { label: "Next", tone: "warning" },
  later: { label: "Later", tone: "neutral" },
};

function Section({ section }: { section: RunSection }) {
  const tone = sectionTone[section.status];
  // A finished block folds away so the page stays on what is happening; its results are one tap off.
  return (
    <li>
      <details open={section.status !== "done"} className="rounded-card bg-surface border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{section.title}</span>
          <Pill tone={tone.tone} dot={section.status === "now"}>
            {tone.label}
          </Pill>
        </summary>
        {section.rows.length === 0 ? (
          <p className="text-muted border-t px-3 py-2.5 text-xs">Nobody is entered yet.</p>
        ) : (
          <ul className="divide-y border-t">
            {section.rows.map((row) => (
              <Row key={row.key} row={row} />
            ))}
          </ul>
        )}
      </details>
    </li>
  );
}

function Row({ row }: { row: RunRow }) {
  const icon =
    row.status === "done" ? (
      <Check aria-hidden className="text-success size-4" />
    ) : row.status === "now" ? (
      <CircleDot aria-hidden className="text-danger size-4" />
    ) : row.status === "next" ? (
      <ArrowRight aria-hidden className="text-accent size-4" />
    ) : row.status === "absent" ? (
      <UserX aria-hidden className="text-muted size-4" />
    ) : (
      <Circle aria-hidden className="text-muted size-4" />
    );
  return (
    <li
      data-status={row.status}
      aria-current={row.status === "now" ? "step" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-2.5 px-3 py-2",
        row.status === "now" && "bg-primary-deep",
        row.status === "absent" && "opacity-60",
      )}
    >
      <span className="grid size-5 shrink-0 place-items-center">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-[13px]", row.status === "now" && "font-bold")}>
          {row.title}
        </span>
        <span className="text-muted block truncate text-[11px]">{row.detail}</span>
      </span>
    </li>
  );
}
