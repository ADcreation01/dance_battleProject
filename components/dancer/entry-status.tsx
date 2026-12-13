"use client";

import { Check, Clock, X } from "lucide-react";
import Link from "next/link";
import { PosterArt } from "@/components/stage/poster-art";
import { Pill } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { formatDate, formatPrice } from "@/lib/format";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { useEntry } from "@/lib/data/registrations";
import { describeRegistration, ticketCode, type Registration } from "@/lib/mock/registrations";
import { previewDecide } from "@/lib/mock/registrations-store";
import { hasSupabase } from "@/lib/supabase/env";
import { formatUtr } from "@/lib/validation/registration";
import { cn } from "@/lib/utils";
import { Steps } from "./steps";

type StepState = "done" | "now" | "next" | "failed";

function timeline(
  registration: Registration,
  payee: string,
): { label: string; note: string; state: StepState }[] {
  const { status } = registration;
  return [
    { label: "Registered", note: "Your seat is requested", state: "done" },
    {
      label: "Payment submitted",
      note: registration.utr
        ? `UTR ${formatUtr(registration.utr)}`
        : "Pay and upload the screenshot",
      state: status === "pending_payment" ? "now" : "done",
    },
    {
      label: status === "rejected" ? "Payment rejected" : "Organizer review",
      note:
        status === "rejected"
          ? (registration.rejectReason ?? "Upload a new screenshot")
          : `${payee} matches the UTR with their bank`,
      state:
        status === "pending_payment"
          ? "next"
          : status === "pending_review"
            ? "now"
            : status === "rejected"
              ? "failed"
              : "done",
    },
    {
      label: "QR ticket issued",
      note: status === "approved" ? "Show it at the gate" : "Appears here and in My tickets",
      state: status === "approved" ? "done" : "next",
    },
  ];
}

const dots: Record<StepState, string> = {
  done: "bg-success text-success-foreground",
  now: "bg-warning text-warning-foreground animate-pulse",
  next: "bg-surface-raised text-muted border",
  failed: "bg-danger text-danger-foreground",
};

function Timeline({ registration, payee }: { registration: Registration; payee: string }) {
  return (
    <ol className="flex flex-col">
      {timeline(registration, payee).map((step, index, all) => (
        <li key={step.label} className="relative flex gap-3 pb-4 last:pb-0">
          {index < all.length - 1 && (
            <span
              aria-hidden
              className={cn(
                "absolute top-7 bottom-0 left-3.5 w-0.5 -translate-x-1/2",
                step.state === "done" ? "bg-success" : "bg-border",
              )}
            />
          )}
          <span
            className={cn("grid size-7 shrink-0 place-items-center rounded-full", dots[step.state])}
          >
            {step.state === "done" ? (
              <Check aria-hidden className="size-4" />
            ) : step.state === "failed" ? (
              <X aria-hidden className="size-4" />
            ) : (
              <Clock aria-hidden className="size-4" />
            )}
            <span className="sr-only">
              {{ done: "Done", now: "Now", next: "Later", failed: "Rejected" }[step.state]}
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn("font-semibold", step.state === "next" && "text-muted")}>
              {step.label}
            </p>
            <p className={cn("text-xs", step.state === "failed" ? "text-danger" : "text-muted")}>
              {step.note}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const headline = {
  pending_payment: {
    title: "Payment needed",
    body: "Pay the organizer and upload the screenshot to finish.",
  },
  pending_review: {
    title: "Under review",
    body: "You will get your QR ticket here and by email once it is approved.",
  },
  approved: { title: "You are in", body: "Your payment is approved and your QR ticket is ready." },
  rejected: {
    title: "Payment rejected",
    body: "Fix it and upload again. Your registration is still here.",
  },
} as const;

/** PAY-1 and PAY-2 from the dancer's side: where the payment stands. */
export function EntryStatus({ id }: { id: string }) {
  const catalogue = useCatalogue();
  const { ready, registration } = useEntry(id);
  const described = registration && describeRegistration(registration, catalogue);

  if (!ready || !catalogue.ready) return <PageSkeleton />;
  if (!registration || !described) {
    return (
      <EmptyState
        title="Registration not found"
        action={
          <Link href="/dancer/tickets" className={buttonClass({ variant: "secondary" })}>
            See my tickets
          </Link>
        }
      >
        We could not find this registration on this phone.
      </EmptyState>
    );
  }

  const { event, categoryNames, totalPaise } = described;
  const { status } = registration;
  const { title, body } = headline[status];

  return (
    <div className="flex flex-col gap-4">
      {status !== "rejected" && <Steps current={status === "approved" ? 3 : 2} />}

      <div className="flex flex-col items-center gap-1.5 py-2 text-center">
        <span
          className={cn(
            "grid size-20 place-items-center rounded-full border-2",
            status === "approved" && "border-success text-success",
            status === "rejected" && "border-danger text-danger",
            (status === "pending_review" || status === "pending_payment") &&
              "border-warning text-warning motion-safe:animate-pulse",
          )}
        >
          {status === "approved" ? (
            <Check aria-hidden className="size-9" />
          ) : status === "rejected" ? (
            <X aria-hidden className="size-9" />
          ) : (
            <Clock aria-hidden className="size-9" />
          )}
        </span>
        <h2 className="display-title mt-1 text-4xl">{title}</h2>
        <p className="text-muted max-w-72 text-[13px]">{body}</p>
      </div>

      <Card className="flex items-center gap-3">
        <PosterArt art={event.art} className="size-14 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{event.name}</p>
          <p className="text-muted truncate text-xs">
            {categoryNames} · {formatDate(event.startsAt)}
          </p>
        </div>
        <div className="text-right">
          <p className="display-name text-lg">{formatPrice(totalPaise)}</p>
          {status === "approved" && (
            <Pill tone="success">{ticketCode(registration, catalogue)}</Pill>
          )}
        </div>
      </Card>

      <Card>
        <Timeline registration={registration} payee={event.organizer.name} />
      </Card>

      {status === "approved" && (
        <Link href={`/dancer/tickets/${id}`} className={buttonClass({ block: true })}>
          Show my ticket
        </Link>
      )}
      {(status === "pending_payment" || status === "rejected") && (
        <Link href={`/dancer/entries/${id}/pay`} className={buttonClass({ block: true })}>
          {status === "rejected" ? "Upload again" : "Pay now"}
        </Link>
      )}

      {!hasSupabase && status === "pending_review" && (
        <div className="rounded-card flex flex-col gap-2 border border-dashed p-3.5">
          <p className="flex items-center gap-2 text-[13px]">
            <Pill tone="warning">Preview only</Pill>
            Organizers decide from their own payments queue. Try both results here.
          </p>
          <div className="flex gap-2">
            <Button
              variant="success"
              size="sm"
              className="flex-1"
              onClick={() => previewDecide(id, "approve")}
            >
              Approve it
            </Button>
            <Button
              variant="danger"
              size="sm"
              className="flex-1"
              onClick={() => previewDecide(id, "reject")}
            >
              Reject it
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
