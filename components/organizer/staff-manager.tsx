"use client";

import { Check, Copy, RefreshCw, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { UndoBar } from "@/components/ui/undo-bar";
import { useSession } from "@/lib/auth/session";
import { hasSupabase } from "@/lib/supabase/env";
import { LiveStaffManager } from "@/components/organizer/live-staff-manager";
import { generateEventCode } from "@/lib/events/draft";
import { formatTime } from "@/lib/format";
import { roleLabels, type Member, type StaffRole } from "@/lib/mock/event-staff";
import {
  decideCorrection,
  invite,
  removeMember,
  restoreMember,
  setCode,
  takenCodes,
  useEventStaff,
} from "@/lib/mock/event-staff-store";

const roles = Object.keys(roleLabels) as StaffRole[];

/** EVT-4 and JDG-6: invite judges and staff, share the event code, decide correction requests. */
export function StaffManager({ eventId }: { eventId: string }) {
  return hasSupabase ? <LiveStaffManager eventId={eventId} /> : <PreviewStaffManager />;
}

/** Sample data, for trying the screen with no database. */
function PreviewStaffManager() {
  const { members, corrections, log, code } = useEventStaff();
  const { session } = useSession();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("judge");
  const [error, setError] = useState("");
  const [removed, setRemoved] = useState<{ member: Member; index: number } | null>(null);

  async function add() {
    const { inviteSchema } = await import("@/lib/validation/registration");
    const parsed = inviteSchema.safeParse({ email });
    if (!parsed.success) {
      setError("Enter a valid email, like name@example.com.");
      return;
    }
    if (!invite(parsed.data.email, role)) {
      setError("This person is already on the list.");
      return;
    }
    setEmail("");
    setError("");
    toast(`Invite sent to ${parsed.data.email}`);
  }

  function drop(member: Member) {
    setRemoved({ member, index: members.findIndex((m) => m.id === member.id) });
    removeMember(member.id);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="display-title page-title text-3xl">Judges &amp; staff</h1>

      <section aria-label="Event code" className="rounded-card bg-surface border p-3.5">
        <p className="text-muted text-[11px] font-bold tracking-wider">EVENT CODE FOR JUDGES</p>
        <p className="display-title mt-1 font-mono text-4xl tracking-[0.2em]">{code}</p>
        <p className="text-muted mt-1 text-xs">
          Judges type it at Join as judge. Change it if it leaks.
        </p>
        <div className="mt-2.5 flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void navigator.clipboard?.writeText(code);
              toast("Code copied");
            }}
          >
            <Copy aria-hidden className="size-4" />
            Copy
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCode(generateEventCode(takenCodes()))}
          >
            <RefreshCw aria-hidden className="size-4" />
            New code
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
          <Button type="submit" disabled={!email.trim()}>
            <UserPlus aria-hidden className="size-5" />
            Send invite
          </Button>
        </form>
      </section>

      <section aria-label="Team">
        <h2 className="text-muted mb-1.5 text-[11px] font-bold tracking-wider">
          TEAM · {members.length}
        </h2>
        <ul className="flex flex-col gap-1.5">
          {members.map((m) => (
            <li
              key={m.id}
              className="rounded-control bg-surface flex min-h-14 items-center gap-2 border pl-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{m.name}</span>
                <span className="text-muted block truncate text-[11px]">
                  {roleLabels[m.role]} · {m.email}
                </span>
              </span>
              <Pill tone={m.status === "active" ? "success" : "gold"}>
                {m.status === "active" ? "Active" : "Invited"}
              </Pill>
              <button
                type="button"
                aria-label={`Remove ${m.name}`}
                onClick={() => drop(m)}
                className="grid size-11 place-items-center"
              >
                <X aria-hidden className="size-4.5" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Correction requests">
        <h2 className="text-muted mb-1.5 text-[11px] font-bold tracking-wider">
          CORRECTION REQUESTS · {corrections.length}
        </h2>
        {corrections.length ? (
          <ul className="flex flex-col gap-2">
            {corrections.map((c) => (
              <li key={c.id} className="rounded-card bg-surface border p-3">
                <p className="text-[13px] font-semibold">{c.judge} asks to change a submission</p>
                <p className="text-muted text-xs">
                  {c.entry} · {formatTime(c.at)}
                </p>
                <p className="mt-1 text-[13px]">
                  <span className="text-muted line-through">{c.was}</span> → <b>{c.now}</b>
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => decideCorrection(c.id, "rejected", session?.name ?? "Organizer")}
                  >
                    <X aria-hidden className="size-4" />
                    Reject
                  </Button>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => decideCorrection(c.id, "approved", session?.name ?? "Organizer")}
                  >
                    <Check aria-hidden className="size-4" />
                    Approve
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted text-[13px]">No requests waiting.</p>
        )}
        {log.length > 0 && (
          <ul aria-label="Decisions" className="text-muted mt-2 flex flex-col gap-1 text-xs">
            {log.map((l) => (
              <li key={l.id}>
                {formatTime(l.at)} · {l.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      {removed && (
        <UndoBar
          key={removed.member.id}
          placement="top"
          message={`Removed ${removed.member.name}`}
          onUndo={() => {
            restoreMember(removed.member, removed.index);
            setRemoved(null);
          }}
          onDone={() => setRemoved(null)}
        />
      )}
    </div>
  );
}
