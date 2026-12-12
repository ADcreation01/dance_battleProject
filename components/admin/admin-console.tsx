"use client";

import { ArrowLeft, BadgeCheck, EyeOff, Eye } from "lucide-react";
import { useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import * as live from "@/lib/data/admin-live";
import { useOrganizerRead } from "@/lib/data/event-builder";
import { formatDate } from "@/lib/format";
import {
  leadStatuses,
  platformCounts,
  type ArtistRequest,
  type LeadRow,
  type LeadStatus,
  type ModerationItem,
  type OrganizerApplication,
  type OrganizerStatus,
} from "@/lib/mock/admin-data";
import * as preview from "@/lib/mock/admin-store";
import { useAdmin } from "@/lib/mock/admin-store";
import { cleanReason } from "@/lib/payments/review";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";

type Tab = "organizers" | "moderation" | "artists" | "leads";
const tabs: { key: Tab; label: string }[] = [
  { key: "organizers", label: "Organizers" },
  { key: "moderation", label: "Moderation" },
  { key: "artists", label: "Artists" },
  { key: "leads", label: "Leads" },
];
const tone = {
  pending: "gold",
  approved: "success",
  rejected: "danger",
  suspended: "danger",
} as const;

/** A reason field that must be filled before the button beside it works. Reasons are kept (ADM-1, ADM-2). */
function ReasonForm({
  label,
  cta,
  onSubmit,
}: {
  label: string;
  cta: string;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const clean = cleanReason(reason);
  return (
    <form
      method="post"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (clean) onSubmit(clean);
      }}
      className="mt-2 flex items-end gap-2"
    >
      <div className="min-w-0 flex-1">
        <Field
          label={label}
          value={reason}
          maxLength={140}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      <Button type="submit" variant="danger" className="h-13" disabled={!clean}>
        {cta}
      </Button>
    </form>
  );
}

type Lead = LeadRow & { phone?: string };
/** Each returns null when it worked, or what to tell the admin. */
type Actions = {
  decide: (
    id: string,
    status: Exclude<OrganizerStatus, "pending">,
    reason?: string,
  ) => Promise<string | null>;
  hide: (item: ModerationItem, hidden: boolean, reason?: string) => Promise<string | null>;
  verify: (id: string, verified: boolean) => Promise<string | null>;
  lead: (id: string, status: LeadStatus) => Promise<string | null>;
};
type Data = {
  counts: readonly { label: string; value: string }[];
  organizers: readonly OrganizerApplication[];
  moderation: readonly ModerationItem[];
  artists: readonly ArtistRequest[];
  leads: readonly Lead[];
};

/** ADM-1 to ADM-5: organizer approvals, hiding content, artist verification, counts and leads. */
export function AdminConsole() {
  return hasSupabase ? <LiveAdminConsole /> : <PreviewAdminConsole />;
}

function LiveAdminConsole() {
  const { state, reload } = useOrganizerRead((db) => live.fetchAdmin(db));
  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") {
    return (
      <EmptyState title="We could not load the admin console">
        Check your connection and refresh. Only the super admin can open this page.
      </EmptyState>
    );
  }
  // Each change is saved, then the lists are read again so they show what the database holds.
  const run = async (action: Promise<{ ok: true } | { ok: false; message: string }>) => {
    const result = await action;
    if (result.ok) reload();
    return result.ok ? null : result.message;
  };
  const actions: Actions = {
    decide: async (id, status, reason) =>
      run(live.decideOrganizer(await getSupabase(), id, status, reason)),
    hide: async (item, hidden, reason) =>
      run(live.setHidden(await getSupabase(), item, hidden, reason)),
    verify: async (id, verified) => run(live.setVerified(await getSupabase(), id, verified)),
    lead: async (id, status) => run(live.setLeadStatus(await getSupabase(), id, status)),
  };
  return <AdminScreen data={state.data} actions={actions} />;
}

/** Sample data, for trying the screen with no database. */
function PreviewAdminConsole() {
  const data = useAdmin();
  const actions: Actions = {
    decide: async (id, status, reason) => (preview.decideOrganizer(id, status, reason), null),
    hide: async (item, hidden, reason) => (preview.setHidden(item.id, hidden, reason), null),
    verify: async (id, verified) => (preview.setVerified(id, verified), null),
    lead: async (id, status) => (preview.setLeadStatus(id, status), null),
  };
  return <AdminScreen data={{ ...data, counts: platformCounts }} actions={actions} preview />;
}

type Act = (change: Promise<string | null>, done?: string) => Promise<boolean>;

/** Approve and reject for a waiting application; suspend or restore for one already decided (ADM-1). */
function OrganizerActions({
  o,
  rejecting,
  setRejecting,
  act,
  actions,
}: {
  o: OrganizerApplication;
  rejecting: string | null;
  setRejecting: (id: string | null) => void;
  act: Act;
  actions: Actions;
}) {
  return (
    <>
      {o.status === "pending" && rejecting !== o.id && (
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <Button variant="danger" size="sm" onClick={() => setRejecting(o.id)}>
            Reject
          </Button>
          <Button
            variant="success"
            size="sm"
            onClick={() => void act(actions.decide(o.id, "approved"), `${o.name} approved`)}
          >
            Approve
          </Button>
        </div>
      )}
      {rejecting === o.id && (
        <ReasonForm
          label={
            o.status === "approved" ? "Reason for suspending" : "Reason (the applicant sees it)"
          }
          cta={o.status === "approved" ? "Suspend" : "Reject"}
          onSubmit={(reason) => {
            setRejecting(null);
            const status = o.status === "approved" ? "suspended" : "rejected";
            void act(actions.decide(o.id, status, reason), `${o.name} ${status}`);
          }}
        />
      )}
      {o.status === "approved" && rejecting !== o.id && (
        <Button variant="secondary" size="sm" className="mt-2.5" onClick={() => setRejecting(o.id)}>
          Suspend
        </Button>
      )}
      {o.status === "suspended" && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-2.5"
          onClick={() => void act(actions.decide(o.id, "approved"), `${o.name} restored`)}
        >
          Restore
        </Button>
      )}
    </>
  );
}

function LeadStatusChips({ l, act, actions }: { l: Lead; act: Act; actions: Actions }) {
  return (
    <div role="group" aria-label={`Status of ${l.name}`} className="mt-2.5 flex flex-wrap gap-2">
      {leadStatuses.map((s) => (
        <Chip key={s} selected={l.status === s} onClick={() => void act(actions.lead(l.id, s))}>
          {s[0]!.toUpperCase() + s.slice(1)}
        </Chip>
      ))}
    </div>
  );
}

/** One label and value on a detail page. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b py-2.5 last:border-b-0">
      <dt className="text-muted text-xs">{label}</dt>
      <dd className="mt-0.5 text-[15px] break-words">{children}</dd>
    </div>
  );
}

/** A social handle or address as a link when it is one. */
function Social({ value }: { value: string }) {
  const url = /^https?:\/\//i.test(value)
    ? value
    : /^[\w-]+(\.[\w-]+)+\//.test(value)
      ? `https://${value}`
      : null;
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline">
      {value}
    </a>
  ) : (
    <>{value}</>
  );
}

/**
 * ADM-1: everything about one application. Phone and UPI ID stay hidden until the application is
 * approved; the name, city and social link are enough to decide.
 */
function OrganizerDetail({
  o,
  rejecting,
  setRejecting,
  act,
  actions,
}: {
  o: OrganizerApplication;
  rejecting: string | null;
  setRejecting: (id: string | null) => void;
  act: Act;
  actions: Actions;
}) {
  const decided = o.status === "approved" || o.status === "suspended";
  const hidden = <span className="text-muted">Shown after you approve this application.</span>;
  return (
    <section aria-label={`Organizer ${o.name}`} className="rounded-card bg-surface border p-4">
      <div className="flex items-start gap-2">
        <h1 className="display-title min-w-0 flex-1 text-2xl">{o.name}</h1>
        <Pill tone={tone[o.status]}>{o.status[0]!.toUpperCase() + o.status.slice(1)}</Pill>
      </div>
      <dl className="mt-2">
        <Row label="City">{o.city}</Row>
        <Row label="Social link">
          <Social value={o.social} />
        </Row>
        <Row label="Applied on">{formatDate(o.appliedAt)}</Row>
        <Row label="Phone">{decided ? <a href={`tel:+91${o.phone}`}>{o.phone}</a> : hidden}</Row>
        <Row label="UPI ID">{decided ? o.upiId || "Not given" : hidden}</Row>
        {o.reason && <Row label="Reason given">{o.reason}</Row>}
      </dl>
      <OrganizerActions
        o={o}
        rejecting={rejecting}
        setRejecting={setRejecting}
        act={act}
        actions={actions}
      />
    </section>
  );
}

/** ADM-5: everything a "Talk to us" request says, with its status. */
function LeadDetail({ l, act, actions }: { l: Lead; act: Act; actions: Actions }) {
  return (
    <section aria-label={`Lead ${l.name}`} className="rounded-card bg-surface border p-4">
      <h1 className="display-title text-2xl">{l.name}</h1>
      <dl className="mt-2">
        <Row label="Phone">
          {l.phone ? <a href={`tel:+91${l.phone}`}>{l.phone}</a> : "Not given"}
        </Row>
        <Row label="Organization">{l.organization || "Not given"}</Row>
        <Row label="City">{l.city}</Row>
        <Row label="Event type">{l.eventType}</Row>
        <Row label="Expected">{l.expected}</Row>
        <Row label="Message">{l.message || "No message"}</Row>
        {l.receivedAt && <Row label="Received on">{formatDate(l.receivedAt)}</Row>}
      </dl>
      <LeadStatusChips l={l} act={act} actions={actions} />
    </section>
  );
}

function AdminScreen({
  data,
  actions,
  preview: isPreview = false,
}: {
  data: Data;
  actions: Actions;
  preview?: boolean;
}) {
  const { organizers, moderation, artists, leads, counts } = data;
  const [tab, setTab] = useState<Tab>("organizers");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [hiding, setHiding] = useState<string | null>(null);
  const [open, setOpen] = useState<{ kind: "organizer" | "lead"; id: string } | null>(null);
  const pending = organizers.filter((o) => o.status === "pending").length;
  const newLeads = leads.filter((l) => l.status === "new").length;

  /** Runs a change, tells the admin if it failed, and says what happened if it worked. */
  async function act(change: Promise<string | null>, done?: string) {
    const failed = await change;
    if (failed) toast(failed);
    else if (done) toast(done);
    return failed === null;
  }

  const openOrganizer =
    open?.kind === "organizer" ? organizers.find((o) => o.id === open.id) : null;
  const openLead = open?.kind === "lead" ? leads.find((l) => l.id === open.id) : null;
  if (openOrganizer || openLead) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <Button variant="secondary" size="sm" onClick={() => setOpen(null)}>
            <ArrowLeft aria-hidden className="size-4" />
            Back to {openOrganizer ? "organizers" : "leads"}
          </Button>
        </div>
        {openOrganizer && (
          <OrganizerDetail
            o={openOrganizer}
            rejecting={rejecting}
            setRejecting={setRejecting}
            act={act}
            actions={actions}
          />
        )}
        {openLead && <LeadDetail l={openLead} act={act} actions={actions} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="display-title page-title text-3xl">Admin</h1>

      <section aria-label="Platform counts" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {counts.map((c) => (
          <div key={c.label} className="rounded-card bg-surface tile-tint border p-3">
            <p className="display-title text-3xl">{c.value}</p>
            <p className="text-muted text-xs">{c.label}</p>
          </div>
        ))}
      </section>

      <div role="group" aria-label="Section" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Chip key={t.key} selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label}
            {t.key === "organizers" && pending > 0 ? ` · ${pending}` : ""}
            {t.key === "leads" && newLeads > 0 ? ` · ${newLeads}` : ""}
          </Chip>
        ))}
      </div>

      {tab === "organizers" && (
        <ul className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:items-start">
          {organizers.map((o) => (
            <li key={o.id} className="rounded-card bg-surface border p-3.5">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{o.name}</p>
                  <p className="text-muted text-xs">
                    {o.city} · applied {formatDate(o.appliedAt)}
                  </p>
                </div>
                <Pill tone={tone[o.status]}>{o.status[0]!.toUpperCase() + o.status.slice(1)}</Pill>
              </div>
              {o.reason && <p className="text-muted mt-1 text-xs">Reason: {o.reason}</p>}
              <Button
                variant="secondary"
                size="sm"
                className="mt-2.5"
                aria-label={`View details of ${o.name}`}
                onClick={() => setOpen({ kind: "organizer", id: o.id })}
              >
                View details
              </Button>
              <OrganizerActions
                o={o}
                rejecting={rejecting}
                setRejecting={setRejecting}
                act={act}
                actions={actions}
              />
            </li>
          ))}
        </ul>
      )}

      {tab === "moderation" && (
        <ul className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:items-start">
          {moderation.map((m) => (
            <li key={m.id} className="rounded-card bg-surface border p-3.5">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{m.title}</p>
                  <p className="text-muted text-xs">
                    {m.kind} · {m.owner}
                  </p>
                </div>
                {m.hidden ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void act(actions.hide(m, false), "Shown again")}
                  >
                    <Eye aria-hidden className="size-4" />
                    Show
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => setHiding(m.id)}>
                    <EyeOff aria-hidden className="size-4" />
                    Hide
                  </Button>
                )}
              </div>
              {m.hidden && m.reason && (
                <p className="text-warning mt-1 text-xs">Hidden: {m.reason}</p>
              )}
              {hiding === m.id && (
                <ReasonForm
                  label="Reason (logged)"
                  cta="Hide"
                  onSubmit={(reason) => {
                    setHiding(null);
                    void act(actions.hide(m, true, reason), "Hidden");
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === "artists" && (
        <ul className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:items-start">
          {artists.map((a) => (
            <li key={a.id} className="rounded-card bg-surface flex items-center gap-2 border p-3.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-semibold">
                  {a.name}
                  {a.verified && (
                    <BadgeCheck aria-label="Verified" className="text-gold size-4.5" />
                  )}
                </p>
                <p className="text-muted text-xs">
                  {a.city} · {a.styles}
                </p>
              </div>
              <Button
                variant={a.verified ? "secondary" : "primary"}
                size="sm"
                onClick={() => void act(actions.verify(a.id, !a.verified))}
              >
                {a.verified ? "Remove ring" : "Verify"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {tab === "leads" && (
        <ul className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:items-start">
          {leads.map((l) => (
            <li key={l.id} className="rounded-card bg-surface border p-3.5">
              <p className="font-semibold">
                {l.name}
                {l.organization && (
                  <span className="text-muted font-normal"> · {l.organization}</span>
                )}
              </p>
              <p className="text-muted text-xs">
                {l.city} · {l.eventType} · {l.expected}
              </p>
              {l.message && <p className="mt-1 line-clamp-2 text-[13px]">{l.message}</p>}
              <Button
                variant="secondary"
                size="sm"
                className="mt-2.5"
                aria-label={`View details of ${l.name}`}
                onClick={() => setOpen({ kind: "lead", id: l.id })}
              >
                View details
              </Button>
              <LeadStatusChips l={l} act={act} actions={actions} />
            </li>
          ))}
        </ul>
      )}
      {tab === "organizers" && organizers.length === 0 && (
        <p className="text-muted text-[13px]">No applications yet.</p>
      )}
      {tab === "moderation" && moderation.length === 0 && (
        <p className="text-muted text-[13px]">No events or profiles yet.</p>
      )}
      {tab === "artists" && artists.length === 0 && (
        <p className="text-muted text-[13px]">No artist profiles yet.</p>
      )}
      {tab === "leads" && leads.length === 0 && (
        <p className="text-muted text-[13px]">No requests yet. They arrive from Talk to us.</p>
      )}
      {isPreview && (
        <p className="text-warning text-xs">Preview only: decisions stay in this tab.</p>
      )}
    </div>
  );
}
