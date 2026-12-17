"use client";

import { Download, Monitor, Play, ScanLine, CreditCard, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LiveBadge } from "@/components/ui/badge";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { Button, buttonClass } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { can } from "@/lib/auth/access";
import { useSession } from "@/lib/auth/session";
import { toStatus, type EventStatus } from "@/lib/data/event-builder-rows";
import { useOrganizerRead } from "@/lib/data/event-builder";
import { setEventStatus } from "@/lib/data/event-manage";
import { getSupabase } from "@/lib/supabase/client";
import { fetchOverview } from "@/lib/data/overview-live";
import type { Figures } from "@/lib/data/overview-rows";
import { downloadCsv } from "@/lib/export/csv";
import { formatDate, formatPrice } from "@/lib/format";
import { findEvent } from "@/lib/mock/data";
import { useEventFigures } from "@/lib/mock/figures";
import { scheduleToday } from "@/lib/mock/organizer";
import { hasSupabase } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

function Stat({
  label,
  value,
  note,
  href,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  href?: string;
  tone?: "warning" | "success" | "accent";
}) {
  const body = (
    <>
      <p className="text-muted text-[11px] font-bold tracking-wider">{label}</p>
      <p
        className={cn(
          "display-title mt-1 text-3xl",
          tone === "success" && "text-success",
          tone === "accent" && "text-accent",
        )}
      >
        {value}
      </p>
      <p className={cn("text-xs", tone === "warning" ? "text-gold" : "text-muted")}>{note}</p>
    </>
  );
  const frame = cn(
    "rounded-control glass-card block p-3",
    href && "card-lift",
    tone === "warning" && "border-gold",
  );
  return href ? (
    <Link href={href} className={frame}>
      {body}
    </Link>
  ) : (
    <div className={frame}>{body}</div>
  );
}

type Schedule = readonly { time: string; label: string; now?: boolean }[];

/** PAY-3 and TIX-3: the money, the queue and the door at a glance, per category. */
export function Overview({ eventId }: { eventId: string }) {
  return hasSupabase ? <LiveOverview eventId={eventId} /> : <PreviewOverview eventId={eventId} />;
}

function LiveOverview({ eventId }: { eventId: string }) {
  const { state, reload } = useOrganizerRead((db) => fetchOverview(db, eventId), eventId);
  // The numbers move while people register and pay, so they are read again every 15 seconds.
  useEffect(() => {
    const timer = setInterval(reload, 15_000);
    return () => clearInterval(timer);
  });
  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error" || !state.data) {
    return (
      <EmptyState title="We could not open this event">
        Check your connection and refresh the page.
      </EmptyState>
    );
  }
  const d = state.data;
  return (
    <OverviewScreen
      eventId={eventId}
      title={d.title}
      startsAt={d.startsAt}
      venue={d.venue}
      status={toStatus(d.status)}
      onStatus={async (next) => {
        const result = await setEventStatus(await getSupabase(), eventId, next);
        if (result.ok) reload();
        return result.ok ? null : result.message;
      }}
      figures={d.figures}
    />
  );
}

/** Sample data, for trying the screen with no database. */
function PreviewOverview({ eventId }: { eventId: string }) {
  const event = findEvent(eventId);
  const sample = useEventFigures(eventId);
  const [status, setStatus] = useState<EventStatus | null>(null);
  if (!event) return null;
  const figures: Figures = {
    ...sample,
    rows: sample.rows.map((r) => ({
      id: r.category.id,
      name: r.category.name,
      capacity: r.category.capacity,
      registered: r.registered,
      approved: r.approved,
      pending: r.pending,
      rejected: r.rejected,
      approvedPaise: r.approvedPaise,
      checkedIn: r.checkIns.checkedIn,
      tickets: r.checkIns.total,
    })),
  };
  return (
    <OverviewScreen
      eventId={eventId}
      title={event.name}
      startsAt={event.startsAt}
      venue={event.venue}
      status={status ?? (event.status === "live" ? "live" : "published")}
      onStatus={async (next) => {
        setStatus(next);
        return null;
      }}
      figures={figures}
      schedule={scheduleToday}
    />
  );
}

function OverviewScreen({
  eventId,
  title,
  startsAt,
  venue,
  status,
  onStatus,
  figures,
  schedule,
}: {
  eventId: string;
  title: string;
  startsAt: string | null;
  venue: string;
  status: EventStatus;
  /** Starts or ends the event. Returns null when it worked, or what to tell the organizer. */
  onStatus: (next: "live" | "done") => Promise<string | null>;
  figures: Figures;
  /** The day's order of events. The database has no schedule yet, so the live screen omits it. */
  schedule?: Schedule;
}) {
  const { session } = useSession();
  const live = status === "live";
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [statusError, setStatusError] = useState("");
  const base = `/organizer/events/${eventId}`;

  async function change(next: "live" | "done") {
    setBusy(true);
    setStatusError("");
    const failed = await onStatus(next);
    setBusy(false);
    if (failed) {
      setStatusError(failed);
      return;
    }
    setConfirmEnd(false);
    toast(next === "live" ? "Event started" : "Event ended");
  }
  const actions = [
    { tool: "payments", href: `${base}/payments`, label: "Approve payments", icon: CreditCard },
    { tool: "gate", href: `/gate/${eventId}`, label: "Open scanner", icon: ScanLine },
    { tool: "control", href: `/control/${eventId}`, label: "Run the show", icon: Play },
    { tool: null, href: `/screen/${eventId}`, label: "Battle screen link", icon: Monitor },
  ] as const;

  function exportCsv() {
    downloadCsv(`${eventId}-payments.csv`, [
      ["Category", "Registered", "Approved", "Pending", "Rejected", "Approved amount (INR)"],
      ...figures.rows.map((r) => [
        r.name,
        r.registered,
        r.approved,
        r.pending,
        r.rejected,
        r.approvedPaise / 100,
      ]),
    ]);
    toast("Payments summary exported");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="display-title page-title text-4xl">{title}</h1>
            {live && <LiveBadge />}
          </div>
          <p className="text-muted text-xs">
            {startsAt ? `${formatDate(startsAt)} · ` : ""}
            {venue ? `${venue} · ` : ""}
            {figures.rows.length} {figures.rows.length === 1 ? "category" : "categories"}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={exportCsv}>
          <Download aria-hidden className="size-4" />
          Export CSV
        </Button>
      </div>

      {(status === "published" || live || status === "done") && (
        <section
          aria-label="Event day"
          className="rounded-card bg-surface flex flex-wrap items-center gap-3 border p-3.5"
        >
          <div className="min-w-0 flex-1">
            <h2 className="text-muted text-[11px] font-bold tracking-wider">EVENT DAY</h2>
            <p className="text-[13px]">
              {status === "published" &&
                "Not started. Start the event when the doors open: judges and the battle screen follow it."}
              {live &&
                !confirmEnd &&
                "The event is running. Tickets keep selling until they close."}
              {live && confirmEnd && "End the event now? The event shows as finished."}
              {status === "done" && "The event is finished."}
            </p>
            {statusError && (
              <p role="alert" className="text-danger mt-1 text-xs">
                {statusError}
              </p>
            )}
          </div>
          {status === "published" && (
            <Button disabled={busy} onClick={() => void change("live")}>
              <Play aria-hidden className="size-4" />
              Start event
            </Button>
          )}
          {live && !confirmEnd && (
            <Button variant="secondary" onClick={() => setConfirmEnd(true)}>
              <Square aria-hidden className="size-4" />
              End event
            </Button>
          )}
          {live && confirmEnd && (
            <div className="grid w-full grid-cols-2 gap-2.5 sm:w-auto">
              <Button variant="secondary" onClick={() => setConfirmEnd(false)}>
                Keep running
              </Button>
              <Button variant="danger" disabled={busy} onClick={() => void change("done")}>
                Yes, end event
              </Button>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat
          label="REGISTRATIONS"
          value={String(figures.registered)}
          note={`${figures.rejected} rejected`}
        />
        <Stat
          label="APPROVED"
          value={formatPrice(figures.approvedPaise)}
          note={`${figures.approved} payments`}
          tone="success"
        />
        <Stat
          label="PENDING"
          value={String(figures.pending)}
          note={figures.pending ? "Review now →" : "All caught up"}
          href={can(session, { tool: "payments", eventId }) ? `${base}/payments` : undefined}
          tone="warning"
        />
        <Stat
          label="CHECKED IN"
          value={`${figures.checkedIn.checkedIn} / ${figures.checkedIn.total}`}
          note={`${Math.round((figures.checkedIn.checkedIn / Math.max(1, figures.checkedIn.total)) * 100)}% of tickets`}
          tone="accent"
        />
      </div>

      <section aria-label="By category" className="rounded-card bg-surface border p-3.5">
        <h2 className="text-muted mb-2 text-[11px] font-bold tracking-wider">BY CATEGORY</h2>
        <ul className="flex flex-col gap-3.5">
          {figures.rows.map((row) => (
            <li key={row.id}>
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="font-semibold">{row.name}</span>
                <span className="text-muted font-mono text-xs">
                  {row.registered}/{row.capacity}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`${row.name} seats filled`}
                aria-valuenow={row.registered}
                aria-valuemax={row.capacity}
                className="bg-surface-raised mt-1.5 h-2 overflow-hidden rounded-full"
              >
                <div
                  className="bg-primary h-full rounded-full"
                  style={{
                    width: `${Math.min(100, (row.registered / Math.max(1, row.capacity)) * 100)}%`,
                  }}
                />
              </div>
              <p className="text-muted mt-1.5 text-xs">
                {row.approved} approved · {row.pending} pending · {row.rejected} rejected ·{" "}
                {formatPrice(row.approvedPaise)} · {row.checkedIn} checked in
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Quick actions">
        <h2 className="text-muted mb-1.5 text-[11px] font-bold tracking-wider">QUICK ACTIONS</h2>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {actions
            .filter((a) => !a.tool || can(session, { tool: a.tool, eventId }))
            .map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  buttonClass({ variant: "secondary" }),
                  "h-auto min-h-20 flex-col gap-2 py-3 text-[13px]",
                )}
              >
                <Icon aria-hidden className="text-accent size-5" />
                {label}
              </Link>
            ))}
        </div>
      </section>

      {schedule && (
        <section aria-label="Run of show today">
          <h2 className="text-muted mb-1.5 text-[11px] font-bold tracking-wider">RUN OF SHOW</h2>
          <ul className="rounded-control bg-surface divide-y border">
            {schedule.map((row) => (
              <li key={row.label} className="flex min-h-11 items-center gap-3 px-3 text-[13px]">
                <span className="text-accent w-16 font-mono text-xs">{row.time}</span>
                <span className="flex-1">{row.label}</span>
                {row.now && <span className="text-danger text-[11px] font-bold">NOW</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
