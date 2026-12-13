"use client";

import { Zap } from "lucide-react";
import Link from "next/link";
import { PosterArt } from "@/components/stage/poster-art";
import { QrCode } from "@/components/stage/qr-code";
import { Pill } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { formatDate, formatTime } from "@/lib/format";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { useEntry } from "@/lib/data/registrations";
import { useTicketLink } from "@/lib/data/use-ticket-link";
import { describeRegistration, ticketCode } from "@/lib/mock/registrations";
import { cn } from "@/lib/utils";

/** TIX-1: the QR ticket. */
export function TicketView({ id }: { id: string }) {
  const catalogue = useCatalogue();
  const { ready, registration } = useEntry(id);
  const described = registration && describeRegistration(registration, catalogue);
  const code = registration ? ticketCode(registration, catalogue) : "";
  const qr = useTicketLink(id, `BK-TICKET:${code}`);

  if (!ready || !catalogue.ready) return <PageSkeleton />;
  if (!registration || !described) {
    return (
      <EmptyState
        title="Ticket not found"
        action={
          <Link href="/dancer/tickets" className={buttonClass({ variant: "secondary" })}>
            See my tickets
          </Link>
        }
      >
        We could not find this ticket on this phone.
      </EmptyState>
    );
  }

  if (registration.status !== "approved") {
    return (
      <EmptyState
        title="Ticket not ready yet"
        action={
          <Link href={`/dancer/entries/${id}`} className={buttonClass()}>
            See payment status
          </Link>
        }
      >
        Your QR ticket appears here as soon as the organizer approves your payment.
      </EmptyState>
    );
  }

  const { event, category, categories, categoryNames } = described;
  const used = Boolean(registration.checkedInAt);
  const gates = event.schedule[0];

  return (
    <div className="flex flex-col gap-3.5">
      <article className="rounded-card bg-surface overflow-hidden border">
        <PosterArt art={event.art} ghost={event.shortName.split(" ")[0]} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <Pill tone={used ? "neutral" : "success"} dot>
              {used ? "Checked in" : "Approved"}
            </Pill>
            <span className="font-mono text-xs">{code}</span>
          </div>
          <h2 className="display-title mt-3 text-4xl">{event.name}</h2>
          <p className="text-[13px]">
            {formatDate(event.startsAt)}
            {gates && ` · ${gates.label} ${gates.time}`}
          </p>
        </PosterArt>

        <div aria-hidden className="relative">
          <span className="bg-background absolute -top-3 -left-3 size-6 rounded-full border" />
          <span className="bg-background absolute -top-3 -right-3 size-6 rounded-full border" />
          <div className="mx-4 border-t border-dashed" />
        </div>

        <div className="flex flex-col items-center gap-3 p-4">
          {qr.status === "ready" ? (
            <QrCode
              value={qr.link}
              label={`QR code for ticket ${code}`}
              className={cn("w-full max-w-60", used && "opacity-40")}
            />
          ) : (
            <div
              role={qr.status === "error" ? "alert" : "status"}
              className="rounded-card grid aspect-square w-full max-w-60 place-items-center border p-4 text-center text-[13px]"
            >
              {qr.status === "error" ? qr.message : "Getting your QR code…"}
            </div>
          )}
          <div className="text-center">
            <p className="display-name text-2xl">{registration.displayName}</p>
            <p className="text-muted text-xs">
              {categoryNames} ·{" "}
              {categories.length > 1
                ? "One ticket for all"
                : category.perCrew
                  ? "Crew entry"
                  : "Solo entry"}
            </p>
          </div>
          <dl className="grid w-full grid-cols-2 gap-2 text-center text-xs">
            <div className="rounded-2xl border p-3">
              <dt className="text-muted">Venue</dt>
              <dd className="mt-1 font-semibold">{event.venue}</dd>
            </div>
            <div className="rounded-2xl border p-3">
              <dt className="text-muted">{used ? "Checked in" : "Doors"}</dt>
              <dd className="mt-1 font-semibold">
                {used && registration.checkedInAt
                  ? formatTime(registration.checkedInAt)
                  : (gates?.time ?? formatTime(event.startsAt))}
              </dd>
            </div>
          </dl>
        </div>
      </article>

      <p className="text-muted text-center text-xs">
        {used
          ? "This ticket has been used."
          : "Turn your screen brightness up at the gate. A screenshot of a ticket works once."}
      </p>
      {categories.map((c) => (
        <Link
          key={c.id}
          href={`/flow/${c.id}`}
          className={buttonClass({ variant: "secondary", block: true })}
        >
          <Zap aria-hidden className="size-4.5" />
          {categories.length > 1 ? `Follow my journey: ${c.name}` : "Follow my journey"}
        </Link>
      ))}
    </div>
  );
}
