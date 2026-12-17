"use client";

import { Check, CircleAlert } from "lucide-react";
import { formatDate, formatPrice } from "@/lib/format";
import {
  istLocalToUtc,
  priceToPaise,
  publishIssues,
  startLocal,
  type EventDraft,
} from "@/lib/events/draft";
import { whenLabel } from "@/lib/events/sales";
import { formatLabels } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";
import { JudgeCountNotice } from "./judge-count-notice";
import { PaymentPanel } from "./payment-panel";

/** EVT-1 step 5: payment details, then a check that everything needed is there. */
export function StepPublish({ draft }: { draft: EventDraft }) {
  const issues = publishIssues(draft);
  return (
    <div className="flex flex-col gap-3.5">
      <PaymentPanel draft={draft} />

      <section aria-label="Summary" className="rounded-card bg-surface border p-3.5">
        <p className="display-name text-xl">{draft.title || "Untitled event"}</p>
        <p className="text-muted text-xs">
          {draft.date ? formatDate(istLocalToUtc(startLocal(draft))) : "No date yet"}
          {draft.venue ? ` · ${draft.venue}` : ""}
        </p>
        {draft.date && draft.endsAt && draft.salesOpenAt && draft.salesCloseAt && (
          <p className="text-muted mt-1 text-xs">
            Event {whenLabel(istLocalToUtc(startLocal(draft)))} to{" "}
            {whenLabel(istLocalToUtc(draft.endsAt))}. Tickets{" "}
            {whenLabel(istLocalToUtc(draft.salesOpenAt))} to{" "}
            {whenLabel(istLocalToUtc(draft.salesCloseAt))}.
          </p>
        )}
        <ul className="divide-y mt-2">
          {draft.categories.map((c) => (
            <li key={c.id} className="flex min-h-11 items-center gap-2 text-[13px]">
              <span className="flex-1 font-semibold">{c.name}</span>
              <span className="text-muted text-xs">
                {formatLabels[c.format]} · {c.capacity} seats
              </span>
              <span className="font-bold">
                {c.priceRupees ? formatPrice(priceToPaise(c.priceRupees)) : "Free"}
              </span>
            </li>
          ))}
          {draft.audience.on && (
            <li className="flex min-h-11 items-center gap-2 text-[13px]">
              <span className="flex-1 font-semibold">Audience ticket</span>
              <span className="text-muted text-xs">{draft.audience.seats} places</span>
              <span className="font-bold">
                {draft.audience.priceRupees
                  ? formatPrice(priceToPaise(draft.audience.priceRupees))
                  : "Free"}
              </span>
            </li>
          )}
        </ul>
        <p className="text-muted mt-2 text-xs">
          {draft.judgeEmails.length} judge invite{draft.judgeEmails.length === 1 ? "" : "s"} ready
        </p>
      </section>

      {issues.length === 0 ? (
        <p role="status" className="text-success flex items-center gap-2 text-[13px] font-semibold">
          <Check aria-hidden className="size-4.5" />
          Everything needed is here. You can publish.
        </p>
      ) : (
        <div role="status" className="border-warning rounded-control border p-3">
          <p className="text-warning mb-1.5 flex items-center gap-2 text-[13px] font-semibold">
            <CircleAlert aria-hidden className="size-4.5" />
            Before you can publish
          </p>
          <ul className="text-muted list-disc pl-5 text-xs">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}
      <JudgeCountNotice draft={draft} />
      {!hasSupabase && (
        <p className="text-warning text-xs">
          Preview only: publishing here clears the draft and shows a message.
        </p>
      )}
    </div>
  );
}
