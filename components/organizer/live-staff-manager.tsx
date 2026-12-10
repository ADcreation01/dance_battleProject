"use client";

import { Copy, RefreshCw, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { UndoBar } from "@/components/ui/undo-bar";
import { useOrganizerRead } from "@/lib/data/event-builder";
import {
  fetchStaff,
  inviteStaff,
  newEventCode,
  removeStaff,
  type StaffMember,
  type StaffRole,
} from "@/lib/data/event-manage";
import { roleLabels } from "@/lib/mock/event-staff";
import { getSupabase } from "@/lib/supabase/client";

const roles = Object.keys(roleLabels) as StaffRole[];
const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** EVT-4: invite judges and staff by email, share the event code. Reads and writes event_staff. */
export function LiveStaffManager({ eventId }: { eventId: string }) {
  const { state, reload } = useOrganizerRead((db) => fetchStaff(db, eventId), eventId);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("judge");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  // The row hidden while its undo bar is showing. It is deleted when the bar runs out.
  const [removing, setRemoving] = useState<StaffMember | null>(null);

  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") {
    return (
      <EmptyState title="We could not load your team">
        Check your connection and refresh the page.
      </EmptyState>
    );
  }
  const members = state.data.members.filter((m) => m.id !== removing?.id);
  const shownCode = code || state.data.code;

  async function add() {
    const clean = email.trim().toLowerCase();
    if (!emailOk.test(clean)) {
      setError("Enter a valid email, like name@example.com.");
      return;
    }
    setBusy(true);
    const result = await inviteStaff(await getSupabase(), eventId, clean, role);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setEmail("");
    setError("");
    toast(`Invite saved for ${clean}`);
    reload();
  }

  async function finishRemoval(member: StaffMember) {
    const result = await removeStaff(await getSupabase(), member.id);
    setRemoving(null);
    if (!result.ok) toast(result.message);
    reload();
  }

  async function changeCode() {
    const result = await newEventCode(await getSupabase(), eventId);
    if (result.ok) setCode(result.data);
    else toast(result.message);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="display-title page-title text-3xl">Judges &amp; staff</h1>

      <section aria-label="Event code" className="rounded-card bg-surface border p-3.5">
        <p className="text-muted text-[11px] font-bold tracking-wider">EVENT CODE FOR JUDGES</p>
        <p className="display-title mt-1 font-mono text-4xl tracking-[0.2em]">
          {shownCode || "······"}
        </p>
        <p className="text-muted mt-1 text-xs">
          Judges type it at Join as judge. Change it if it leaks.
        </p>
        <div className="mt-2.5 flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={!shownCode}
            onClick={() => {
              void navigator.clipboard?.writeText(shownCode);
              toast("Code copied");
            }}
          >
            <Copy aria-hidden className="size-4" />
            Copy
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void changeCode()}>
            <RefreshCw aria-hidden className="size-4" />
            {shownCode ? "New code" : "Make a code"}
          </Button>
        </div>
      </section>

      <section aria-label="Invite">
        <h2 className="text-muted mb-1.5 text-[11px] font-bold tracking-wider">INVITE SOMEONE</h2>
        <form
          method="post"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
          className="flex flex-col gap-3"
        >
          <Field
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            error={error}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
          />
          <SelectField
            label="Role"
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleLabels[r]}
              </option>
            ))}
          </SelectField>
          <Button type="submit" disabled={!email.trim() || busy}>
            <UserPlus aria-hidden className="size-5" />
            Send invite
          </Button>
          <p className="text-muted text-xs">
            They join the team the next time they log in with this email.
          </p>
        </form>
      </section>

      <section aria-label="Team">
        <h2 className="text-muted mb-1.5 text-[11px] font-bold tracking-wider">
          TEAM · {members.length}
        </h2>
        {members.length ? (
          <ul className="flex flex-col gap-1.5">
            {members.map((m) => (
              <li
                key={m.id}
                className="rounded-control bg-surface flex min-h-14 items-center gap-2 border pl-3"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{m.name}</span>
                  <span className="text-muted block truncate text-[11px]">
                    {roleLabels[m.role]}
                    {m.email && m.email !== m.name ? ` · ${m.email}` : ""}
                  </span>
                </span>
                <Pill tone={m.status === "active" ? "success" : "gold"}>
                  {m.status === "active" ? "Active" : "Invited"}
                </Pill>
                <button
                  type="button"
                  aria-label={`Remove ${m.name}`}
                  disabled={removing !== null}
                  onClick={() => setRemoving(m)}
                  className="grid size-11 place-items-center"
                >
                  <X aria-hidden className="size-4.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted text-[13px]">
            No one yet. Invite judges and staff above, or share the event code.
          </p>
        )}
      </section>

      {removing && (
        <UndoBar
          key={removing.id}
          placement="top"
          message={`Removed ${removing.name}`}
          onUndo={() => setRemoving(null)}
          onDone={() => void finishRemoval(removing)}
        />
      )}
    </div>
  );
}
