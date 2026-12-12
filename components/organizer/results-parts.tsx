"use client";

import { Download, Printer } from "lucide-react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import type { Ranked } from "@/lib/scoring/ranking";
import { cn } from "@/lib/utils";

export type Mode = "placements" | "totals" | "full";
export const modes: { key: Mode; label: string; about: string }[] = [
  { key: "placements", label: "Placements", about: "Everyone sees the order only." },
  { key: "totals", label: "Totals", about: "Order and each entry's total." },
  { key: "full", label: "Full sheets", about: "Order, totals and each judge's score." },
];

export function ResultsHeader({
  title,
  subtitle,
  published,
}: {
  title: string;
  subtitle: string;
  published: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h1 className="display-title page-title text-4xl">{title}</h1>
        <p className="text-muted text-xs">{subtitle}</p>
      </div>
      <Pill tone={published ? "success" : "neutral"}>
        {published ? "Published" : "Not published"}
      </Pill>
    </div>
  );
}

/** Level entries share a place. The preview can pick who goes first; the live page shows the tie. */
export function TieNotice({
  tied,
  onPick,
}: {
  tied: readonly Ranked[];
  onPick?: (id: string) => void;
}) {
  if (tied.length === 0) return null;
  return (
    <div role="status" className="border-warning rounded-control border p-3">
      <p className="text-warning text-[13px] font-semibold">
        {tied.map((t) => t.name).join(" and ")} are level for place {tied[0]!.place}
      </p>
      <p className="text-muted text-xs">
        {onPick
          ? "Nothing separates them. Pick who goes first, or run a tie-break battle."
          : "Nothing separates them, so they share the place. Run a tie-break battle if you need one winner."}
      </p>
      {onPick && (
        <div className="mt-2 flex flex-wrap gap-2">
          {tied.map((t) => (
            <Button key={t.id} variant="secondary" size="sm" onClick={() => onPick(t.id)}>
              {t.name} first
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResultsTable({
  caption,
  ranked,
  judges,
  mode,
  notes,
}: {
  caption: string;
  ranked: readonly Ranked[];
  judges: readonly string[];
  mode: Mode;
  notes: Record<string, string>;
}) {
  return (
    <>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-[13px]">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-raised text-muted text-[11px] tracking-wider uppercase">
            <tr>
              <th scope="col" className="px-3 py-2.5">
                Place
              </th>
              <th scope="col" className="px-3 py-2.5">
                Name
              </th>
              {mode !== "placements" && (
                <th scope="col" className="px-3 py-2.5 text-right">
                  Total
                </th>
              )}
              {mode === "full" &&
                judges.map((j) => (
                  <th key={j} scope="col" className="px-3 py-2.5 text-right">
                    {j}
                  </th>
                ))}
            </tr>
          </thead>
          <tbody>
            {ranked.map((r) => (
              <tr key={r.id} className={cn("border-t", r.place === 1 && "bg-primary-deep")}>
                <td className="px-3 py-3 font-mono">
                  {r.place === 1 ? <span className="text-gold">1</span> : r.place}
                </td>
                <td className="px-3 py-3 font-semibold">
                  {r.name}
                  {r.penalty > 0 && (
                    <span className="text-warning block text-[11px] font-normal">
                      {notes[r.id] ?? `Penalty −${r.penalty}`}
                    </span>
                  )}
                </td>
                {mode !== "placements" && (
                  <td className="px-3 py-3 text-right font-mono">{r.total}</td>
                )}
                {mode === "full" &&
                  judges.map((j) => {
                    const t = r.judgeTotals.find((x) => x.judge === j);
                    return (
                      <td
                        key={j}
                        className={cn(
                          "px-3 py-3 text-right font-mono",
                          t?.dropped && "text-muted line-through",
                        )}
                      >
                        {t?.total ?? "–"}
                      </td>
                    );
                  })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {mode === "full" && (
        <p className="text-muted text-xs">A crossed-out score was dropped (highest or lowest).</p>
      )}
    </>
  );
}

export function PublishPanel({
  mode,
  onMode,
  published,
  onToggle,
  busy,
}: {
  mode: Mode;
  onMode: (mode: Mode) => void;
  published: boolean;
  onToggle: () => void;
  busy?: boolean;
}) {
  return (
    <section
      aria-label="Publish"
      className="rounded-card bg-surface flex flex-col gap-3 border p-3.5 print:hidden"
    >
      <h2 className="text-muted text-[11px] font-bold tracking-wider">WHAT THE PUBLIC SEES</h2>
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => (
          <Chip key={m.key} selected={mode === m.key} onClick={() => onMode(m.key)}>
            {m.label}
          </Chip>
        ))}
      </div>
      <p className="text-muted text-xs">{modes.find((m) => m.key === mode)!.about}</p>
      <Button
        variant={published ? "secondary" : "primary"}
        block
        disabled={busy}
        onClick={onToggle}
      >
        {published ? "Unpublish results" : "Publish results"}
      </Button>
    </section>
  );
}

export function ExportBar({ onCsv }: { onCsv: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 print:hidden">
      <Button variant="secondary" size="sm" onClick={onCsv}>
        <Download aria-hidden className="size-4" />
        Download CSV
      </Button>
      <Button variant="secondary" size="sm" onClick={() => window.print()}>
        <Printer aria-hidden className="size-4" />
        Save as PDF
      </Button>
    </div>
  );
}
