"use client";

import { Ban, CalendarClock, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { groupByStyle } from "@/lib/events/styles";
import { ShowSetup } from "@/components/organizer/show-setup";
import {
  fetchSetup,
  cancelEvent,
  deleteEvent,
  saveCategoryLimits,
  saveSchedule,
  type Schedule,
} from "@/lib/data/event-manage";
import { istLocal, statusLabels, type EventStatus } from "@/lib/data/event-builder-rows";
import { useOrganizerRead } from "@/lib/data/event-builder";
import {
  canDeleteEvent,
  capacityIssue,
  istLocalToUtc,
  priceToPaise,
  scheduleIssues,
} from "@/lib/events/draft";
import { whenLabel } from "@/lib/events/sales";
import { templates } from "@/lib/events/templates";
import { formatDate, formatPrice } from "@/lib/format";
import { categoriesOf, findEvent, formatLabels, type Format } from "@/lib/mock/data";
import { cleanReason } from "@/lib/payments/review";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";

type Override = { capacity?: number; priceRupees?: number };

/** What the setup screen shows, from sample data or from the database. */
export type SetupModel = {
  title: string;
  startsAt: string;
  /** The whole schedule as "YYYY-MM-DDTHH:MM" in IST; a field is empty when not set. */
  schedule: Schedule;
  venue: string;
  city: string;
  status: EventStatus;
  /** No entries at all: the event can be deleted, not only cancelled. */
  deletable: boolean;
  categories: {
    id: string;
    name: string;
    style: string;
    formatLabel: string;
    about: string;
    pricePaise: number;
    capacity: number;
    registered: number;
  }[];
};
type Values = { seats: number; price: number };
/** Each returns null when it worked, or what to tell the organizer. */
type Actions = {
  save: (id: string, values: Values) => Promise<string | null>;
  saveSchedule: (values: Schedule) => Promise<string | null>;
  cancel: (reason: string) => Promise<string | null>;
  remove: () => Promise<string | null>;
};

/** EVT-1, EVT-3, EVT-5: the event as published, with seats, prices and close dates, and cancel. */
export function EventSetup({ eventId }: { eventId: string }) {
  return hasSupabase ? (
    <LiveEventSetup eventId={eventId} />
  ) : (
    <PreviewEventSetup eventId={eventId} />
  );
}

function LiveEventSetup({ eventId }: { eventId: string }) {
  const router = useRouter();
  const { state, reload } = useOrganizerRead((db) => fetchSetup(db, eventId), eventId);
  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error" || !state.data) {
    return (
      <EmptyState title="We could not open this event">
        Check your connection and refresh, or go back to My events.
      </EmptyState>
    );
  }
  const data = state.data;
  const model: SetupModel = {
    title: data.title,
    startsAt: data.startsAt ?? new Date().toISOString(),
    venue: data.venue,
    city: data.city,
    schedule: {
      startsAt: istLocal(data.startsAt),
      endsAt: data.schedule.endsAt,
      salesOpenAt: data.schedule.salesOpenAt,
      salesCloseAt: data.schedule.salesCloseAt,
    },
    status: data.status,
    deletable: data.deletable,
    categories: data.categories.map((c) => ({
      id: c.id,
      name: c.name,
      style: c.style,
      formatLabel: c.format in formatLabels ? formatLabels[c.format as Format] : c.format,
      about: c.format in templates ? templates[c.format as Format].about : "",
      pricePaise: c.pricePaise,
      capacity: c.capacity,
      registered: c.registered,
    })),
  };
  const actions: Actions = {
    save: async (id, v) => {
      const result = await saveCategoryLimits(await getSupabase(), id, {
        pricePaise: priceToPaise(v.price),
        capacity: v.seats,
      });
      if (result.ok) reload();
      return result.ok ? null : result.message;
    },
    saveSchedule: async (values) => {
      const result = await saveSchedule(await getSupabase(), eventId, values);
      if (result.ok) reload();
      return result.ok ? null : result.message;
    },
    cancel: async (reason) => {
      const result = await cancelEvent(await getSupabase(), eventId, reason);
      if (result.ok) reload();
      return result.ok ? null : result.message;
    },
    remove: async () => {
      const result = await deleteEvent(await getSupabase(), eventId);
      if (result.ok) router.push("/organizer");
      return result.ok ? null : result.message;
    },
  };
  return (
    <SetupScreen
      model={model}
      actions={actions}
      show={<ShowSetup eventId={eventId} status={data.status} />}
    />
  );
}

/** Sample data, for trying the screen with no database. */
function PreviewEventSetup({ eventId }: { eventId: string }) {
  const event = findEvent(eventId);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [cancelled, setCancelled] = useState(false);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  if (!event) return null;
  const categories = categoriesOf(eventId).map((c) => {
    const o = overrides[c.id] ?? {};
    return {
      id: c.id,
      name: c.name,
      style: c.style ?? "",
      formatLabel: formatLabels[c.format],
      about: c.about,
      pricePaise: o.priceRupees !== undefined ? priceToPaise(o.priceRupees) : c.pricePaise,
      capacity: o.capacity ?? c.capacity,
      registered: c.capacity - c.seatsLeft,
    };
  });
  const total = categories.reduce((n, c) => n + c.registered, 0);
  const model: SetupModel = {
    title: event.name,
    startsAt: event.startsAt,
    schedule: schedule ?? {
      startsAt: istLocal(event.startsAt),
      endsAt: istLocal(event.endsAt),
      salesOpenAt: istLocal(event.ticketsOpenAt ?? event.startsAt),
      salesCloseAt: istLocal(event.ticketsCloseAt ?? event.endsAt),
    },
    venue: event.venue,
    city: event.city,
    status: cancelled ? "cancelled" : "published",
    deletable: canDeleteEvent(total),
    categories,
  };
  const actions: Actions = {
    save: async (id, v) => {
      setOverrides((o) => ({
        ...o,
        [id]: { capacity: v.seats, priceRupees: v.price },
      }));
      return null;
    },
    saveSchedule: async (values) => {
      setSchedule(values);
      return null;
    },
    cancel: async () => {
      setCancelled(true);
      toast("Preview: event cancelled and registrants told");
      return null;
    },
    remove: async () => {
      setCancelled(true);
      toast("Preview: event deleted");
      return null;
    },
  };
  return <SetupScreen model={model} actions={actions} />;
}

function SetupScreen({
  model,
  actions,
  show,
}: {
  model: SetupModel;
  actions: Actions;
  /** The run-of-show section, only with the database (it reads entries and stages). */
  show?: React.ReactNode;
}) {
  type Row = SetupModel["categories"][number];
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState({ seats: "", price: "" });
  const [times, setTimes] = useState<Schedule | null>(null);
  const [timesError, setTimesError] = useState("");
  const [formError, setFormError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const categories = model.categories;
  const cancelled = model.status === "cancelled";
  const closed = cancelled || model.status === "done";
  const total = categories.reduce((n, c) => n + c.registered, 0);
  const status = statusLabels[model.status];

  function open(c: Row) {
    setEditing(c);
    setFormError("");
    setForm({ seats: String(c.capacity), price: String(c.pricePaise / 100) });
  }

  function openTimes() {
    setTimes({ ...model.schedule });
    setTimesError("");
  }

  async function saveTimes() {
    if (!times) return;
    const missing = Object.values(times).some((v) => !v);
    const order = scheduleIssues({
      date: times.startsAt.slice(0, 10),
      time: times.startsAt.slice(11, 16),
      endsAt: times.endsAt,
      salesOpenAt: times.salesOpenAt,
      salesCloseAt: times.salesCloseAt,
    });
    const problem = missing
      ? "Fill in all four times."
      : (order.endsAt ?? order.salesCloseAt ?? null);
    if (problem) {
      setTimesError(problem);
      return;
    }
    setBusy(true);
    const failed = await actions.saveSchedule(times);
    setBusy(false);
    if (failed) {
      setTimesError(failed);
      return;
    }
    setTimes(null);
    toast("Times saved");
  }

  async function save() {
    if (!editing) return;
    const seats = Number(form.seats);
    const price = Number(form.price);
    const problem =
      capacityIssue(seats, editing.registered) ??
      (!Number.isInteger(price) || price < 0 ? "Enter a whole number of rupees." : null);
    if (problem) {
      setFormError(problem);
      return;
    }
    setBusy(true);
    const failed = await actions.save(editing.id, { seats, price });
    setBusy(false);
    if (failed) {
      setFormError(failed);
      return;
    }
    setEditing(null);
    toast("Saved");
  }

  async function confirmCancel() {
    setBusy(true);
    setCancelError("");
    const failed = model.deletable
      ? await actions.remove()
      : await actions.cancel(cleanReason(reason) ?? "");
    setBusy(false);
    if (failed) {
      setCancelError(failed);
      return;
    }
    setCancelOpen(false);
    if (!model.deletable) toast("Event cancelled");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="display-title page-title text-4xl">Event setup</h1>
          <p className="text-muted text-xs">
            {model.title} · {formatDate(model.startsAt)} · {model.venue}, {model.city}
          </p>
        </div>
        <Pill tone={status.tone}>{status.label}</Pill>
      </div>

      <section aria-label="Schedule" className="flex flex-col gap-2.5">
        <h2 className="text-muted text-[11px] font-bold tracking-wider">EVENT AND TICKET TIMES</h2>
        <div className="rounded-card bg-surface flex items-start gap-3 border p-3.5">
          <div className="min-w-0 flex-1 text-[13px]">
            <TimeRow label="Event starts" value={model.schedule.startsAt} />
            <TimeRow label="Event ends" value={model.schedule.endsAt} />
            <TimeRow label="Tickets open" value={model.schedule.salesOpenAt} />
            <TimeRow label="Tickets close" value={model.schedule.salesCloseAt} />
          </div>
          <Button variant="secondary" size="sm" onClick={openTimes} disabled={closed}>
            <CalendarClock aria-hidden className="size-4" />
            Change
          </Button>
        </div>
        <p className="text-muted text-xs">
          Tickets stay on sale after the event starts, until the closing time. Times are in India
          time (IST).
        </p>
      </section>

      <section aria-label="Categories" className="flex flex-col gap-2.5">
        <h2 className="text-muted text-[11px] font-bold tracking-wider">CATEGORIES</h2>
        {groupByStyle(categories).flatMap((group, _, groups) => [
          group.style || groups.length > 1 ? (
            <h3 key={`style-${group.style || "other"}`} className="display-title mt-1 text-xl">
              {group.style || "Other"}
            </h3>
          ) : null,
          ...group.categories.map((c) => {
            return (
              <div
                key={c.id}
                className="rounded-card bg-surface flex items-center gap-3 border p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-muted text-xs">
                    {c.formatLabel}
                    {c.about ? ` · ${c.about}` : ""}
                  </p>
                  <p className="mt-1 text-xs">
                    <b>{formatPrice(c.pricePaise)}</b> · {c.registered}/{c.capacity} seats
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => open(c)}
                  aria-label={`Edit ${c.name}`}
                  disabled={closed}
                >
                  <Pencil aria-hidden className="size-4" />
                  Edit
                </Button>
              </div>
            );
          }),
        ])}
        <p className="text-muted text-xs">
          Formats, rounds and judging are set in the wizard when you create an event. They cannot be
          changed after people register.
        </p>
      </section>

      {show}

      <section aria-label="Cancel event" className="rounded-card border-danger border p-3.5">
        <h2 className="text-danger text-[11px] font-bold tracking-wider">CANCEL EVENT</h2>
        <p className="text-muted mt-1 text-[13px]">
          {model.deletable
            ? "No one has registered, so you can delete this event."
            : `${total} people have registered, so this event cannot be deleted. You can cancel it and every registrant is told.`}
        </p>
        <Button
          variant="danger"
          size="sm"
          className="mt-2.5"
          disabled={closed}
          onClick={() => setCancelOpen(true)}
        >
          <Ban aria-hidden className="size-4" />
          {cancelled ? "Event cancelled" : model.deletable ? "Delete event" : "Cancel event"}
        </Button>
      </section>

      <Sheet open={times !== null} onClose={() => setTimes(null)} title="Event and ticket times">
        {times && (
          <form
            method="post"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void saveTimes();
            }}
            className="flex flex-col gap-3"
          >
            <Field
              label="Event starts"
              type="datetime-local"
              value={times.startsAt}
              onChange={(e) => setTimes({ ...times, startsAt: e.target.value })}
            />
            <Field
              label="Event ends"
              type="datetime-local"
              value={times.endsAt}
              onChange={(e) => setTimes({ ...times, endsAt: e.target.value })}
            />
            <Field
              label="Tickets open"
              type="datetime-local"
              value={times.salesOpenAt}
              onChange={(e) => setTimes({ ...times, salesOpenAt: e.target.value })}
            />
            <Field
              label="Tickets close"
              type="datetime-local"
              value={times.salesCloseAt}
              onChange={(e) => setTimes({ ...times, salesCloseAt: e.target.value })}
            />
            {timesError && (
              <p role="alert" className="text-danger text-xs">
                {timesError}
              </p>
            )}
            <Button type="submit" block disabled={busy}>
              Save times
            </Button>
          </form>
        )}
      </Sheet>

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.name ?? "Category"}
      >
        <form
          method="post"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="flex flex-col gap-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Price (₹)"
              inputMode="numeric"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value.replace(/\D/g, "") })}
            />
            <Field
              label="Seats"
              inputMode="numeric"
              value={form.seats}
              onChange={(e) => setForm({ ...form, seats: e.target.value.replace(/\D/g, "") })}
            />
          </div>
          {editing && editing.registered > 0 && (
            <p className="text-muted text-xs">
              {editing.registered} already registered at the old price keep what they paid.
            </p>
          )}
          {formError && (
            <p role="alert" className="text-danger text-xs">
              {formError}
            </p>
          )}
          <Button type="submit" block disabled={busy}>
            Save changes
          </Button>
        </form>
      </Sheet>

      <Sheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={model.deletable ? "Delete this event?" : "Cancel this event?"}
      >
        <p className="text-muted mb-3 text-[13px]">
          {model.deletable
            ? "No one has registered. The event and its categories are removed for good."
            : `The event shows as cancelled, with your reason, to the ${total} people who registered. Approved payments are not refunded here: you settle those with them directly.`}
        </p>
        {!model.deletable && (
          <Field
            label="Reason (shown to registrants)"
            value={reason}
            maxLength={140}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
        {cancelError && (
          <p role="alert" className="text-danger mt-2 text-xs">
            {cancelError}
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Button variant="secondary" onClick={() => setCancelOpen(false)}>
            Keep event
          </Button>
          <Button
            variant="danger"
            disabled={busy || (!model.deletable && cleanReason(reason) === null)}
            onClick={() => void confirmCancel()}
          >
            {model.deletable ? "Delete event" : "Cancel event"}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

function TimeRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex justify-between gap-3 py-0.5">
      <span className="text-muted">{label}</span>
      <b>{value ? whenLabel(istLocalToUtc(value)) : "Not set"}</b>
    </p>
  );
}
