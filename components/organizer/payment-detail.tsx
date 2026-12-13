"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Chip } from "@/components/ui/chip";
import { useCatalogue } from "@/lib/data/catalogue-store";
import {
  categoryIdsOfPayment,
  cleanReason,
  reasonMaxLength,
  rejectPresets,
  type Checks,
  type PaymentItem,
} from "@/lib/payments/review";
import { cn } from "@/lib/utils";
import { PaymentChecks } from "./payment-checks";
import { PaymentReceipt } from "./payment-receipt";

/** One payment: the screenshot, the checks, a reject reason, and the two buttons. */
export function PaymentDetail({
  item,
  checks,
  reason,
  onReason,
  onApprove,
  onReject,
}: {
  item: PaymentItem;
  checks: Checks;
  reason: string;
  onReason: (reason: string) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const [typing, setTyping] = useState(false);
  const { findCategory } = useCatalogue();
  const categoryNames = categoryIdsOfPayment(item)
    .map((id) => findCategory(id)?.name)
    .filter(Boolean)
    .join(" + ");
  const canReject = cleanReason(reason) !== null;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center gap-3">
        <Avatar name={item.name} />
        <div className="min-w-0 flex-1">
          <p className="display-title text-2xl">{item.name}</p>
          <p className="text-muted text-xs">
            {categoryNames} · Entry #{item.entryNo ?? item.id.slice(3)}
          </p>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <PaymentReceipt item={item} />
        <PaymentChecks item={item} checks={checks} />
      </div>

      <div>
        <p className="text-muted mb-1.5 text-[11px] font-bold tracking-wider">REJECT REASON</p>
        <div className="flex flex-wrap gap-2">
          {rejectPresets.map((preset) => (
            <Chip
              key={preset}
              selected={reason === preset}
              onClick={() => {
                setTyping(false);
                onReason(reason === preset ? "" : preset);
              }}
            >
              {preset}
            </Chip>
          ))}
          <Chip
            selected={typing}
            onClick={() => {
              setTyping(true);
              onReason("");
            }}
          >
            Other
          </Chip>
        </div>
        {typing && (
          <input
            aria-label="Reject reason"
            value={reason}
            maxLength={reasonMaxLength}
            onChange={(change) => onReason(change.target.value)}
            placeholder="Tell them what to fix"
            className="rounded-control bg-surface focus:border-primary mt-2 h-12 w-full border-[1.5px] px-3.5 text-base outline-none"
          />
        )}
      </div>

      <div className="bg-background/95 sticky bottom-[var(--team-tabs,0px)] -mx-4.5 grid grid-cols-2 gap-2.5 border-t px-4.5 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:static lg:mx-0 lg:border-0 lg:p-0">
        <button
          type="button"
          onClick={onReject}
          disabled={!canReject}
          aria-keyshortcuts="R"
          className={cn(
            "rounded-control border-danger text-danger flex h-14 touch-manipulation items-center justify-center gap-2 border-[1.5px] font-bold",
            "transition-transform duration-75 enabled:active:scale-[0.97] disabled:opacity-35",
          )}
        >
          <X aria-hidden className="size-5" />
          REJECT
          <kbd className="hidden rounded border px-1.5 text-[10px] lg:inline">R</kbd>
        </button>
        <button
          type="button"
          onClick={onApprove}
          aria-keyshortcuts="A"
          className="rounded-control bg-success text-success-foreground flex h-14 touch-manipulation items-center justify-center gap-2 font-bold transition-transform duration-75 active:scale-[0.97]"
        >
          <Check aria-hidden className="size-5" />
          APPROVE
          <kbd className="hidden rounded border border-current/40 px-1.5 text-[10px] lg:inline">
            A
          </kbd>
        </button>
      </div>
      {!canReject && <p className="text-muted -mt-1.5 text-xs">Pick a reason to enable Reject.</p>}
    </div>
  );
}
