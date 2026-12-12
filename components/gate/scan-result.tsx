"use client";

import { Check, Clock, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "@/components/ui/toast";
import { formatTime } from "@/lib/format";
import { findCategory } from "@/lib/mock/data";
import type { ScanResult } from "@/lib/tickets/check-in";
import { cn } from "@/lib/utils";

const copy = {
  not_approved: {
    title: "Not approved yet",
    line: "This entry is still waiting for payment approval. Send them to the help desk.",
  },
  wrong_event: { title: "Wrong event", line: "This ticket is for a different event." },
  invalid: {
    title: "Invalid code",
    line: "Check the code and try again, or search by name.",
  },
} as const;

const AUTO_CLOSE_MS = 2000;

/**
 * TIX-2: the whole screen goes green or red. Green clears itself after 2 seconds so the next
 * person can be scanned; red stays until someone taps, so it is never missed.
 */
export function ScanResultScreen({
  result,
  gate,
  onClose,
}: {
  result: ScanResult;
  gate: string;
  onClose: () => void;
}) {
  const ok = result.kind === "valid";
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!ok) return;
    const timer = setTimeout(() => close.current(), AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [ok]);

  const ticket = "ticket" in result ? result.ticket : undefined;
  const categoryName = ticket && (ticket.categoryName ?? findCategory(ticket.categoryId)?.name);
  const heading =
    result.kind === "valid"
      ? "Valid"
      : result.kind === "already"
        ? "Already checked in"
        : result.kind === "error"
          ? "Could not check"
          : copy[result.kind].title;

  return (
    <div
      role="alertdialog"
      aria-label={heading}
      aria-live="assertive"
      onClick={onClose}
      className={cn(
        "fixed inset-0 z-[60] flex flex-col items-center gap-3 px-6 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center",
        ok ? "bg-success text-success-foreground" : "bg-danger text-danger-foreground",
      )}
    >
      <span className="grid size-28 place-items-center rounded-full bg-black/15">
        {ok ? <Check aria-hidden className="size-16" /> : <X aria-hidden className="size-16" />}
      </span>
      <h1 className="display-title text-6xl leading-none">{heading}</h1>
      {ticket && <p className="display-name text-3xl">{ticket.name}</p>}

      {result.kind === "valid" && (
        <>
          {categoryName && <p className="font-semibold">{categoryName}</p>}
          <p className="inline-flex items-center gap-1.5 rounded-full bg-black/10 px-3 py-1.5 text-[13px] font-semibold">
            <Clock aria-hidden className="size-3.5" />
            Checked in {formatTime(result.ticket.checkedInAt!)} · {gate}
          </p>
          <p className="mt-auto text-[13px] opacity-75">Next scan in 2 s · tap to continue</p>
        </>
      )}

      {result.kind === "already" && (
        <>
          <p className="font-semibold">
            First scan {formatTime(result.ticket.checkedInAt!)}
            {result.ticket.checkedInBy ? ` by ${result.ticket.checkedInBy}` : ""}
          </p>
          <button
            type="button"
            className="mt-auto h-14 w-full rounded-full bg-black/20 text-[15px] font-semibold"
            onClick={(event) => {
              event.stopPropagation();
              toast("Calling the organizer is added with notifications in step 4");
            }}
          >
            Call organizer
          </button>
          <p className="text-xs opacity-80">Tap anywhere else to scan the next ticket</p>
        </>
      )}

      {result.kind !== "valid" && result.kind !== "already" && (
        <>
          <p className="max-w-72 font-semibold">
            {result.kind === "error" ? result.message : copy[result.kind].line}
          </p>
          <p className="mt-auto text-[13px] opacity-80">Tap to scan the next ticket</p>
        </>
      )}
    </div>
  );
}
