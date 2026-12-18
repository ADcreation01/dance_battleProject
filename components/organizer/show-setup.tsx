"use client";

import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { useOrganizerRead } from "@/lib/data/event-builder";
import type { EventStatus } from "@/lib/data/event-builder-rows";
import { addStage, fetchShowSetup, seedBracket, swapEntries } from "@/lib/data/show-setup";
import {
  bracketSizesFor,
  defaultBracketSize,
  moveEntry,
  type ShowCategory,
} from "@/lib/data/show-setup-rows";
import { cn } from "@/lib/utils";
import { getSupabase } from "@/lib/supabase/client";

/**
 * BAT-2, STG-1, AUD-1: the part of event setup that readies the show. A bracket is seeded here, a solo
 * stage or audition is added to the run of show. Without this the control screen has nothing to run.
 */
export function ShowSetup({ eventId, status }: { eventId: string; status: EventStatus }) {
  const { state, reload } = useOrganizerRead(
    (db) => fetchShowSetup(db, eventId),
    `show-${eventId}`,
  );
  const open = status === "published" || status === "live";

  return (
    <section aria-label="Run of show" className="flex flex-col gap-2.5">
      <h2 className="text-muted text-[11px] font-bold tracking-wider">RUN OF SHOW</h2>
      {state.status === "loading" && <Skeleton className="h-24" />}
      {state.status === "error" && (
        <p role="alert" className="text-danger text-xs">
          We could not load the show setup. Check your connection and refresh.
        </p>
      )}
      {state.status === "ready" && state.data.length === 0 && (
        <p className="text-muted text-[13px]">
          None of these categories has a stage to set up. Workshops and audience tickets are not
          judged.
        </p>
      )}
      {state.status === "ready" &&
        state.data.map((c) =>
          c.kind === "bracket" ? (
            <BracketCard
              key={`${c.id}-${c.approved.map((a) => a.id).join()}`}
              category={c}
              open={open}
              onChanged={reload}
            />
          ) : (
            <StageCard key={c.id} category={c} open={open} onChanged={reload} />
          ),
        )}
      <p className="text-muted text-xs">
        {open
          ? "The run of show and the judges' phones follow what you set up here."
          : "The show can be set up once the event is published, until it ends."}
      </p>
    </section>
  );
}

const card = "rounded-card bg-surface flex flex-col gap-2.5 border p-3.5";

function StageCard({
  category,
  open,
  onChanged,
}: {
  category: ShowCategory;
  open: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const how =
    category.kind === "prelim"
      ? "Judges decide on each artist in turn."
      : "Judges score each entry on their own phone.";

  async function add() {
    setBusy(true);
    setError("");
    const result = await addStage(await getSupabase(), category.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    toast("Added to the run of show");
    onChanged();
  }

  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {category.style && (
            <p className="text-accent text-[11px] font-bold tracking-wider uppercase">
              {category.style}
            </p>
          )}
          <p className="font-semibold">{category.name}</p>
          <p className="text-muted text-xs">
            {how} {category.approved.length} approved.
          </p>
        </div>
        {category.stage ? (
          <Pill tone="success">On the run of show</Pill>
        ) : (
          <Button size="sm" variant="secondary" disabled={busy || !open} onClick={() => void add()}>
            Add to run of show
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

function BracketCard({
  category,
  open,
  onChanged,
}: {
  category: ShowCategory;
  open: boolean;
  onChanged: () => void;
}) {
  const approved = category.approved.length;
  const seeded = category.firstRound.length > 0;
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {category.style && (
            <p className="text-accent text-[11px] font-bold tracking-wider uppercase">
              {category.style}
            </p>
          )}
          <p className="font-semibold">{category.name}</p>
          <p className="text-muted text-xs">
            {seeded
              ? `Top ${category.firstRound.length * 2} bracket`
              : `${approved} approved. A bracket needs 4, 8, 16 or 32.`}
          </p>
        </div>
        {seeded && <Pill tone="success">Seeded</Pill>}
      </div>
      {seeded ? (
        <Pairings category={category} open={open} onChanged={onChanged} />
      ) : approved < 4 ? (
        <p className="text-muted text-[13px]">
          Approve at least {4 - approved} more {4 - approved === 1 ? "entry" : "entries"} to seed a
          bracket.
        </p>
      ) : (
        <SeedForm category={category} open={open} onChanged={onChanged} />
      )}
    </div>
  );
}

function SeedForm({
  category,
  open,
  onChanged,
}: {
  category: ShowCategory;
  open: boolean;
  onChanged: () => void;
}) {
  const sizes = bracketSizesFor(category.approved.length);
  const [size, setSize] = useState(defaultBracketSize(category.approved.length) ?? 4);
  const [order, setOrder] = useState(category.approved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function seed() {
    setBusy(true);
    setError("");
    const result = await seedBracket(
      await getSupabase(),
      category.id,
      order.slice(0, size).map((o) => o.id),
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    toast(`Top ${size} bracket seeded`);
    onChanged();
  }

  return (
    <>
      <div role="group" aria-label="Bracket size" className="flex flex-wrap gap-2">
        {sizes.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === size}
            onClick={() => setSize(n)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-[13px] font-semibold",
              n === size
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-surface-raised",
            )}
          >
            Top {n}
          </button>
        ))}
      </div>
      <ol className="flex flex-col gap-1.5">
        {order.map((o, i) => (
          <li
            key={o.id}
            className={cn(
              "bg-surface-raised flex items-center gap-2 rounded-2xl border py-1 pr-1 pl-3",
              i >= size && "opacity-50",
            )}
          >
            <span className="display-title w-6 text-lg">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{o.name}</span>
            {i >= size && <span className="text-muted text-[11px]">Not in bracket</span>}
            <button
              type="button"
              aria-label={`Move ${o.name} up`}
              disabled={i === 0}
              onClick={() => setOrder(moveEntry(order, i, -1))}
              className="grid min-h-11 min-w-11 place-items-center rounded-full disabled:opacity-30"
            >
              <ArrowUp aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Move ${o.name} down`}
              disabled={i === order.length - 1}
              onClick={() => setOrder(moveEntry(order, i, 1))}
              className="grid min-h-11 min-w-11 place-items-center rounded-full disabled:opacity-30"
            >
              <ArrowDown aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ol>
      <p className="text-muted text-xs">
        Listed in the order they registered. The first {size} go in. Seed 1 meets the lowest seed,
        and seeds 1 and 2 can only meet in the final.
      </p>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
      <Button block disabled={busy || !open} onClick={() => void seed()}>
        Seed top {size}
      </Button>
    </>
  );
}

function Pairings({
  category,
  open,
  onChanged,
}: {
  category: ShowCategory;
  open: boolean;
  onChanged: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = category.started || !open;

  async function pick(id: string) {
    if (locked || busy) return;
    if (picked === null) {
      setPicked(id);
      return;
    }
    if (picked === id) {
      setPicked(null);
      return;
    }
    const stageId = category.stage?.id;
    if (!stageId) return;
    setBusy(true);
    setError("");
    const result = await swapEntries(await getSupabase(), stageId, picked, id);
    setBusy(false);
    setPicked(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    toast("Swapped");
    onChanged();
  }

  const side = (who: { id: string; name: string } | null) =>
    who ? (
      <button
        type="button"
        disabled={locked}
        aria-pressed={picked === who.id}
        onClick={() => void pick(who.id)}
        className={cn(
          "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-2xl border px-2 text-[13px] font-semibold",
          picked === who.id
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-surface-raised",
        )}
      >
        {picked === who.id && <Check aria-hidden className="size-4 shrink-0" />}
        <span className="truncate">{who.name}</span>
      </button>
    ) : (
      <span className="text-muted flex min-h-11 flex-1 items-center justify-center text-[13px]">
        To be decided
      </span>
    );

  return (
    <>
      <ul className="flex flex-col gap-1.5">
        {category.firstRound.map((p) => (
          <li key={p.slot} className="flex items-center gap-2">
            <span className="text-muted w-14 shrink-0 text-[11px] font-bold">
              BATTLE {p.slot + 1}
            </span>
            {side(p.a)}
            <span className="text-muted text-xs">vs</span>
            {side(p.b)}
          </li>
        ))}
      </ul>
      <p className="text-muted text-xs">
        {category.started
          ? "The first battle has started, so the bracket is locked."
          : "Tap two dancers to swap them. This locks when the first battle starts."}
      </p>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </>
  );
}
