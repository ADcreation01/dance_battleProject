"use client";

import { AlertTriangle, Check } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { UndoBar } from "@/components/ui/undo-bar";
import type { SoloEntry } from "@/lib/mock/judging";
import type { Outbox } from "@/lib/offline/outbox";
import { sheetTotal, type Criterion } from "@/lib/scoring/total";
import { ScoreChips } from "./score-chips";

/**
 * JDG-4: tap a chip per criterion, see the total grow, submit. The scores go to the outbox, the
 * 3 second undo runs, and then the next entry loads by itself.
 */
export function ScoreSheet({
  outbox,
  entries,
  criteria,
  stageId,
  doneIds = [],
}: {
  outbox: Outbox;
  entries: readonly SoloEntry[];
  criteria: readonly Criterion[];
  stageId: string;
  /** Entries this judge has already scored, for example before the phone was reloaded. */
  doneIds?: readonly string[];
}) {
  // The entries still to score are fixed when the sheet opens, so the list does not shift as
  // scores are saved.
  const [todo] = useState(() => entries.filter((e) => !doneIds.includes(e.id)));
  const skipped = entries.length - todo.length;
  const blank = () => criteria.map(() => null as number | null);
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<(number | null)[]>(blank);
  const [sent, setSent] = useState<string | null>(null);

  const entry = todo[index];
  if (!entry) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <Check aria-hidden className="text-success size-14" />
        <h2 className="display-title text-5xl">All entries scored</h2>
        <p className="text-muted max-w-64 text-[13px]">
          Your scores are saved. The organizer publishes the results.
        </p>
      </div>
    );
  }

  const { total, max, scored, complete } = sheetTotal(scores, criteria);

  function submit() {
    if (!entry || !complete || sent) return;
    navigator.vibrate?.(15);
    const sheet = Object.fromEntries(criteria.map((c, i) => [c.name, scores[i] ?? 0]));
    const item = outbox.enqueue("score", { stageId, entryId: entry.id, scores: sheet });
    setSent(item.clientId);
  }

  function undo() {
    if (sent) outbox.undo(sent);
    setSent(null);
  }

  function next() {
    setSent(null);
    setScores(blank());
    setIndex((current) => current + 1);
    // The next entry starts at the top of the sheet.
    window.scrollTo(0, 0);
  }

  return (
    <div className="flex flex-1 flex-col gap-3.5">
      <div className="flex items-center gap-3">
        <Avatar name={entry.name} />
        <div className="min-w-0 flex-1">
          <p className="display-title text-2xl">{entry.name}</p>
          <p className="text-muted text-xs">
            Entry {skipped + index + 1} of {entries.length} · {entry.note}
          </p>
        </div>
        <p className="rounded-2xl bg-surface border px-3.5 py-2 text-center" aria-live="polite">
          <span className="text-muted block text-[10px] font-bold tracking-wider">TOTAL</span>
          <span className="display-name text-2xl">
            {total}
            <span className="text-muted text-sm"> / {max}</span>
          </span>
        </p>
      </div>

      {criteria.map((criterion, i) => (
        <ScoreChips
          key={criterion.name}
          label={criterion.name}
          value={scores[i] ?? null}
          max={criterion.max}
          disabled={sent !== null}
          onPick={(value) => setScores((current) => current.map((v, j) => (j === i ? value : v)))}
        />
      ))}

      {entry.penalty && (
        <p className="text-warning flex items-center gap-2 text-xs">
          <AlertTriangle aria-hidden className="size-4 shrink-0" />
          Penalty: {entry.penalty}. The organizer applies it, so leave it out of your scores.
        </p>
      )}

      <div className="bg-background/95 sticky bottom-0 -mx-3.5 mt-auto rounded-t-3xl border-t px-3.5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <Button onClick={submit} disabled={!complete || sent !== null} block>
          {complete ? "Submit · next entry loads" : `Score all ${criteria.length} · ${scored} done`}
        </Button>
      </div>

      {sent && (
        <UndoBar
          placement="bottom"
          message={`Scores saved for ${entry.name}`}
          onUndo={undo}
          onDone={next}
        />
      )}
    </div>
  );
}
