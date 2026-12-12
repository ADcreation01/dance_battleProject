"use client";

import { Copy, Mail, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import type { EventDraft } from "@/lib/events/draft";
import { updateDraft } from "@/lib/events/draft-store";
import { ensureEventCode } from "@/lib/data/event-builder";
import { sampleEventCode } from "@/lib/mock/event-staff";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import { JudgeCountNotice } from "./judge-count-notice";
import { JudgeProfiles } from "./judge-profiles";
import type { Errors } from "@/lib/validation/event";

/** EVT-1 step 4 and EVT-4: invite judges by email, or share the event code. */
export function StepJudges({ draft, errors }: { draft: EventDraft; errors: Errors }) {
  const [email, setEmail] = useState("");
  // Live: the real code, made the first time this step opens. Preview: a sample.
  const [liveCode, setLiveCode] = useState("");
  useEffect(() => {
    if (!hasSupabase || !draft.eventId) return;
    let on = true;
    void (async () => {
      try {
        const code = await ensureEventCode(await getSupabase(), draft.eventId);
        if (on && code) setLiveCode(code);
      } catch {
        // The code also shows in Judges & staff once the event is published.
      }
    })();
    return () => {
      on = false;
    };
  }, [draft.eventId]);
  const code = hasSupabase ? liveCode || "······" : sampleEventCode;
  const set = (judgeEmails: string[]) => updateDraft((d) => ({ ...d, judgeEmails }));

  function add() {
    const clean = email.trim().toLowerCase();
    if (!clean || draft.judgeEmails.includes(clean)) return;
    set([...draft.judgeEmails, clean]);
    setEmail("");
  }

  return (
    <div className="flex flex-col gap-3.5">
      <JudgeCountNotice draft={draft} />
      <JudgeProfiles draft={draft} errors={errors} />

      <div className="border-t pt-3.5">
        <h3 className="display-name text-lg">Invite judges to score</h3>
        <p className="text-muted text-[13px]">
          Invites and the 6-digit code are how judges open the judge app. Emails are never shown on
          the event page. You can skip this and add judges later from Judges &amp; staff.
        </p>
      </div>
      <form
        method="post"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="flex items-end gap-2"
      >
        <div className="min-w-0 flex-1">
          <Field
            label="Judge email"
            type="email"
            inputMode="email"
            autoComplete="off"
            icon={<Mail aria-hidden className="size-4.5 shrink-0" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Button type="submit" className="h-13" disabled={!email.trim()}>
          Add
        </Button>
      </form>

      {draft.judgeEmails.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Invited judges">
          {draft.judgeEmails.map((address, i) => (
            <li
              key={address}
              className="rounded-control bg-surface flex min-h-12 items-center gap-2 border pl-3.5"
            >
              <span className="min-w-0 flex-1 truncate text-[13px]">{address}</span>
              {errors[`email.${i}`] && (
                <span className="text-danger text-xs">Check this email</span>
              )}
              <button
                type="button"
                aria-label={`Remove ${address}`}
                onClick={() => set(draft.judgeEmails.filter((a) => a !== address))}
                className="grid size-12 place-items-center"
              >
                <X aria-hidden className="size-4.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="rounded-card bg-surface border p-3.5">
        <p className="text-muted text-[11px] font-bold tracking-wider">EVENT CODE</p>
        <p className="display-title mt-1 font-mono text-4xl tracking-[0.2em]">{code}</p>
        <p className="text-muted mt-1 text-xs">
          Judges type it at Join as judge.
          {hasSupabase ? "" : " Preview: the real code is made when you publish."}
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-2.5"
          onClick={() => {
            void navigator.clipboard?.writeText(code);
            toast("Code copied");
          }}
        >
          <Copy aria-hidden className="size-4" />
          Copy code
        </Button>
      </div>
    </div>
  );
}
