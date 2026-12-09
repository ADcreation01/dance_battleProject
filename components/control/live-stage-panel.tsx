"use client";

import { Check, Play, SkipForward, Square, UserX } from "lucide-react";
import { RingFace } from "@/components/stage/countdown-ring";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/badge";
import type { ControlActions, ControlData } from "@/lib/data/control-live";
import type { ControlStage } from "@/lib/data/stage-rows";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { cn } from "@/lib/utils";

/**
 * LIVE-1, AUD-1: open a solo stage or an audition for the judges, then run it. A solo stage needs
 * nothing more: judges score on their phones. An audition runs on "Call next".
 */
export function StagePanel({
  mode,
  data,
  actions,
  endsAt,
}: {
  mode: "audition" | "score";
  data: ControlData;
  actions: ControlActions;
  endsAt: number | null;
}) {
  const stages = data.stages.filter((s) => s.mode === mode);
  const open = stages.find((s) => s.status === "live" && s.categoryId === data.categoryId) ?? null;
  const word = mode === "audition" ? "audition" : "solo stage";

  return (
    <div className="flex flex-col gap-3">
      {open ? (
        mode === "audition" ? (
          <AuditionRun stage={open} data={data} actions={actions} endsAt={endsAt} />
        ) : (
          <div className="rounded-card bg-surface flex flex-col gap-3 border p-4 text-[13px]">
            <p className="font-semibold">{open.categoryName} is open for scoring.</p>
            <p className="text-muted">
              Judges score each entry on their own phone and the next entry loads when they submit.
              Close it when the last entry is done.
            </p>
            <Button
              variant="secondary"
              block
              disabled={actions.busy}
              onClick={() => void actions.closeStage(open)}
            >
              <Square aria-hidden className="size-4" />
              Close scoring
            </Button>
          </div>
        )
      ) : (
        <p className="rounded-card bg-surface border p-4 text-[13px]">
          Nothing is open. Pick {mode === "audition" ? "an audition" : "a solo stage"} below to show
          it on the judges&apos; phones.
        </p>
      )}

      <section aria-label={`${word} list`}>
        <h2 className="text-muted mb-1.5 text-[13px] font-semibold">
          {mode === "audition" ? "Auditions" : "Solo stages"}
        </h2>
        {stages.length === 0 ? (
          <p className="text-muted text-xs">
            No {word} in this event. Add a category with this format in the event setup.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {stages.map((stage) => (
              <li
                key={stage.id}
                className="rounded-control bg-surface flex items-center gap-2 border pl-3"
              >
                <span className="min-w-0 flex-1 py-2">
                  <span className="block truncate text-[13px] font-semibold">
                    {stage.categoryName}
                  </span>
                  <span className="text-muted block text-[11px]">
                    {stage.status === "live"
                      ? "Open"
                      : stage.status === "done"
                        ? "Closed"
                        : "Not opened"}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mr-1.5"
                  disabled={stage.status === "done" || actions.busy || open?.id === stage.id}
                  onClick={() => void actions.openStage(stage)}
                >
                  {stage.status === "live" ? "Show" : "Open"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const group = {
  stage: "On stage",
  waiting: "Waiting",
  done: "Done",
  absent: "Absent",
} as const;

function AuditionRun({
  stage,
  data,
  actions,
  endsAt,
}: {
  stage: ControlStage;
  data: ControlData;
  actions: ControlActions;
  endsAt: number | null;
}) {
  const left = useCountdown(endsAt);
  const rows = data.stageQueue;
  const onStage = rows.find((r) => r.entry_id === data.entryId && r.queue_status === "on_stage");
  const waiting = rows.filter((r) => r.queue_status === "waiting").length;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-card from-primary-deep to-surface border bg-gradient-to-br p-3.5">
        <p className="text-muted text-[11px] font-bold tracking-wider">
          {stage.categoryName.toUpperCase()} · {waiting} WAITING
        </p>
        {onStage ? (
          <div className="mt-2 flex items-center gap-3">
            <Avatar name={onStage.name ?? "?"} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="display-title truncate text-3xl">
                {onStage.name ?? `Entry ${onStage.entry_no}`}
              </p>
              <p className="text-muted text-xs" aria-live="polite">
                {data.decided} of {data.judges} judges have decided
              </p>
            </div>
            <RingFace
              left={left ?? stage.seconds}
              total={stage.seconds}
              className="relative size-20 shrink-0"
            />
          </div>
        ) : (
          <p className="mt-2 text-[13px]">
            {waiting > 0 ? "Nobody is on stage. Call the first artist." : "The queue is finished."}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Button
          disabled={actions.busy || (!onStage && waiting === 0)}
          onClick={() => void actions.callNext(stage.id)}
        >
          {onStage ? (
            <SkipForward aria-hidden className="size-5" />
          ) : (
            <Play aria-hidden className="size-5" />
          )}
          {onStage ? "Call next" : "Call first"}
        </Button>
        <Button
          variant="secondary"
          className="text-danger"
          disabled={actions.busy || !onStage}
          onClick={() => onStage && void actions.markAbsent(onStage.entry_id)}
        >
          <UserX aria-hidden className="size-5" />
          Mark absent
        </Button>
      </div>

      <section aria-label="Running order">
        <h2 className="text-muted mb-1.5 text-[13px] font-semibold">Running order</h2>
        <ul className="rounded-control bg-surface divide-y border">
          {rows.map((row) => {
            const key =
              row.queue_status === "on_stage" ? "stage" : (row.queue_status as keyof typeof group);
            return (
              <li key={row.entry_id} className="flex min-h-11 items-center gap-2 px-3 text-[13px]">
                <span className="text-muted w-8 font-mono text-xs">#{row.entry_no}</span>
                <span className={cn("min-w-0 flex-1 truncate", key === "stage" && "font-bold")}>
                  {row.name ?? `Entry ${row.entry_no}`}
                </span>
                {key === "done" && <Check aria-hidden className="text-success size-4" />}
                <Pill tone={key === "stage" ? "success" : key === "absent" ? "danger" : "neutral"}>
                  {group[key] ?? row.queue_status}
                </Pill>
                {key === "absent" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={actions.busy}
                    onClick={() => void actions.reinstate(row.entry_id)}
                  >
                    Back in
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
