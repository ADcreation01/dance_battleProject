"use client";

import { useMemo, useState } from "react";
import { LiveResultsBoard } from "@/components/organizer/live-results-board";
import {
  ExportBar,
  PublishPanel,
  ResultsHeader,
  ResultsTable,
  TieNotice,
  type Mode,
} from "@/components/organizer/results-parts";
import { toast } from "@/components/ui/toast";
import { downloadCsv } from "@/lib/export/csv";
import { penaltyNotes, resultsRules, soloResultEntries } from "@/lib/mock/results-data";
import { breakTie, rankEntries } from "@/lib/scoring/ranking";
import { hasSupabase } from "@/lib/supabase/env";

/** STG-2 to STG-4: ranked from the judges' sheets, published in the form chosen. */
export function ResultsBoard({ eventId }: { eventId: string }) {
  return hasSupabase ? <LiveResultsBoard eventId={eventId} /> : <PreviewResultsBoard />;
}

/** Sample data, for trying the screen with no database. */
function PreviewResultsBoard() {
  const base = useMemo(() => rankEntries(soloResultEntries, resultsRules), []);
  const [ranked, setRanked] = useState(base);
  const [mode, setMode] = useState<Mode>("totals");
  const [published, setPublished] = useState(false);
  const judges = [...new Set(soloResultEntries.flatMap((e) => e.sheets.map((s) => s.judge)))];

  function exportCsv() {
    downloadCsv("solo-stage-results.csv", [
      ["Place", "Name", "Average", "Penalty", "Total", ...judges],
      ...ranked.map((r) => [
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
        subtitle={`Solo Stage · ${soloResultEntries.length} entries · ${judges.length} judges`}
        published={published}
      />
      <p className="text-muted text-[13px]">
        Scores are weighted, the highest and lowest judge total is dropped for each entry, then
        penalties come off. Ties go to Technique, then to the head judge (Kaizen).
      </p>
      <TieNotice
        tied={ranked.filter((r) => r.tied)}
        onPick={(id) => setRanked(breakTie(ranked, id))}
      />
      <ResultsTable
        caption="Solo Stage ranking"
        ranked={ranked}
        judges={judges}
        mode={mode}
        notes={penaltyNotes}
      />
      <PublishPanel
        mode={mode}
        onMode={setMode}
        published={published}
        onToggle={() => {
          setPublished(!published);
          toast(published ? "Results hidden" : "Preview: results published");
        }}
      />
      <ExportBar onCsv={exportCsv} />
    </div>
  );
}
