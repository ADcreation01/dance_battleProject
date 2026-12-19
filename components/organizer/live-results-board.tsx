"use client";

import { useState } from "react";
import {
  ExportBar,
  PublishPanel,
  ResultsHeader,
  ResultsTable,
  TieNotice,
  type Mode,
} from "@/components/organizer/results-parts";
import { Chip } from "@/components/ui/chip";
import { Skeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { judgeNames } from "@/lib/data/results-rows";
import { useResultsLive } from "@/lib/data/results-live";
import { downloadCsv } from "@/lib/export/csv";

const note = "rounded-card bg-surface text-muted border px-4 py-8 text-center text-[13px]";

/** STG-2 to STG-4 on the database: the ranking the judges' sheets give, and the publish switch. */
export function LiveResultsBoard({ eventId }: { eventId: string }) {
  const { state, select, setMode } = useResultsLive(eventId);
  const [picked, setPicked] = useState<Mode>("totals");
  const [busy, setBusy] = useState(false);

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3.5" aria-busy="true">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <p role="alert" className={note}>
        We could not load the results. Check your connection, then reload the page.
      </p>
    );
  }
  const { categories, current } = state.data;
  if (!current) {
    return (
      <div className="flex flex-col gap-3.5">
        <h1 className="display-title page-title text-4xl">Results</h1>
        <p className={note}>
          Nothing is scored in this event. Battles are decided on the run of show, and the champion
          shows on the event page. To rank a solo stage or group category here, add scoring criteria
          to it in Event &amp; categories.
        </p>
      </div>
    );
  }

  const published = current.mode !== "none";
  const mode: Mode = current.mode === "none" ? picked : current.mode;
  const judges = judgeNames(current.ranked);
  const scored = current.ranked.filter((r) => r.judgeTotals.length > 0).length;
  const tied = current.ranked.filter((r) => r.tied && r.judgeTotals.length > 0);

  async function change(next: Mode | "none") {
    setBusy(true);
    try {
      await setMode(current!.categoryId, next);
      toast(next === "none" ? "Results hidden" : "Results published");
    } catch {
      toast("We could not save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    if (!current) return;
    downloadCsv(`${current.name.toLowerCase().replace(/\W+/g, "-")}-results.csv`, [
      ["Place", "Name", "Average", "Penalty", "Total", ...judges],
      ...current.ranked
        .filter((r) => r.judgeTotals.length > 0)
        .map((r) => [
          r.place,
          r.name,
          r.average,
          r.penalty,
          r.total,
          ...judges.map((j) => r.judgeTotals.find((t) => t.judge === j)?.total),
        ]),
    ]);
    toast("Results exported");
  }

  return (
    <div className="flex flex-col gap-3.5">
      <ResultsHeader
        title="Results"
        subtitle={`${current.name} · ${scored} of ${current.entries} entries scored · ${judges.length} judges`}
        published={published}
      />

      {categories.length > 1 && (
        <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Chip key={c.id} selected={c.id === current.categoryId} onClick={() => select(c.id)}>
              {c.name}
            </Chip>
          ))}
        </div>
      )}

      <p className="text-muted text-[13px]">
        Scores are weighted, the highest and lowest judge total is dropped for each entry when the
        category asks for it, then penalties come off. Ties go to the tie-break criterion, then to
        the head judge.
      </p>

      {scored === 0 ? (
        <p className={note}>No scores yet. The ranking appears when judges submit their sheets.</p>
      ) : (
        <>
          <TieNotice tied={tied} />
          <ResultsTable
            caption={`${current.name} ranking`}
            ranked={current.ranked.filter((r) => r.judgeTotals.length > 0)}
            judges={judges}
            mode={mode}
            notes={current.notes}
          />
        </>
      )}

      <PublishPanel
        mode={mode}
        onMode={(m) => (published ? void change(m) : setPicked(m))}
        published={published}
        busy={busy || scored === 0}
        onToggle={() => void change(published ? "none" : mode)}
      />
      <ExportBar onCsv={exportCsv} />
    </div>
  );
}
