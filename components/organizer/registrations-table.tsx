"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { useOrganizerRead } from "@/lib/data/event-builder";
import { fetchRegistrations } from "@/lib/data/overview-live";
import {
  entryStatusLabel as statusLabel,
  entryStatusTone as statusTone,
  entryStatuses,
  type EntryStatus,
  type RegistrationLine,
} from "@/lib/data/overview-rows";
import { downloadCsv } from "@/lib/export/csv";
import { categoriesOf } from "@/lib/mock/data";
import { registrationRows } from "@/lib/mock/organizer";
import { hasSupabase } from "@/lib/supabase/env";

type Status = EntryStatus | "all";
type Category = { id: string; name: string };

/** PAY-3: every entry by category and status, with search and a CSV export. */
export function RegistrationsTable({ eventId }: { eventId: string }) {
  return hasSupabase ? (
    <LiveRegistrations eventId={eventId} />
  ) : (
    <PreviewRegistrations eventId={eventId} />
  );
}

function LiveRegistrations({ eventId }: { eventId: string }) {
  const { state } = useOrganizerRead((db) => fetchRegistrations(db, eventId), eventId);
  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") {
    return (
      <EmptyState title="We could not load the registrations">
        Check your connection and refresh the page.
      </EmptyState>
    );
  }
  return <Table eventId={eventId} categories={state.data.categories} lines={state.data.lines} />;
}

/** Sample data, for trying the screen with no database. */
function PreviewRegistrations({ eventId }: { eventId: string }) {
  const categories = categoriesOf(eventId);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const lines: RegistrationLine[] = registrationRows.map((r) => ({
    no: r.id.slice(3),
    name: r.name,
    categoryId: r.categoryId,
    categoryName: names.get(r.categoryId) ?? "",
    status: r.status,
    utr: r.utr ?? null,
    checkedIn: r.checkedIn,
  }));
  return <Table eventId={eventId} categories={categories} lines={lines} />;
}

function Table({
  eventId,
  categories,
  lines,
}: {
  eventId: string;
  categories: Category[];
  lines: RegistrationLine[];
}) {
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState<Status>("all");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const rows = lines.filter(
    (r) =>
      (category === "all" || r.categoryId === category) &&
      (status === "all" || r.status === status) &&
      (!q || r.name.toLowerCase().includes(q) || r.no.includes(q) || r.utr?.includes(q)),
  );

  function exportCsv() {
    downloadCsv(`${eventId}-registrations.csv`, [
      ["Entry", "Name", "Category", "Status", "UTR", "Checked in"],
      ...rows.map((r) => [
        r.no,
        r.name,
        r.categoryName,
        statusLabel[r.status],
        r.utr,
        r.checkedIn ? "Yes" : "No",
      ]),
    ]);
    toast(`${rows.length} registrations exported`);
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="display-title page-title text-3xl">Registrations</h1>
          <p className="text-muted text-xs" aria-live="polite">
            {rows.length} of {lines.length} entries
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={exportCsv} disabled={rows.length === 0}>
          <Download aria-hidden className="size-4" />
          Export CSV
        </Button>
      </div>

      <label className="sr-only" htmlFor="reg-search">
        Search name, entry number or UTR
      </label>
      <input
        id="reg-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search name, entry or UTR"
        inputMode="search"
        className="rounded-control bg-surface focus:border-primary h-12 w-full border-[1.5px] px-3.5 text-base outline-none"
      />

      <div role="group" aria-label="Category" className="-mx-4.5 flex gap-2 overflow-x-auto px-4.5">
        <Chip selected={category === "all"} onClick={() => setCategory("all")}>
          All categories
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} selected={category === c.id} onClick={() => setCategory(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
      <div role="group" aria-label="Status" className="-mx-4.5 flex gap-2 overflow-x-auto px-4.5">
        {(["all", ...entryStatuses] as const).map((s) => (
          <Chip key={s} selected={status === s} onClick={() => setStatus(s)}>
            {s === "all" ? "Any status" : statusLabel[s]}
          </Chip>
        ))}
      </div>

      {rows.length ? (
        <ul className="flex flex-col gap-1.5">
          {rows.map((r) => (
            <li
              key={r.no}
              className="rounded-control bg-surface flex min-h-14 items-center gap-3 border px-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{r.name}</span>
                <span className="text-muted block truncate text-[11px]">
                  #{r.no} · {r.categoryName}
                  {r.checkedIn ? " · checked in" : ""}
                </span>
              </span>
              <Pill tone={statusTone[r.status]}>{statusLabel[r.status]}</Pill>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No entries">
          Nobody matches these filters. Clear a filter or the search.
        </EmptyState>
      )}
    </div>
  );
}
