"use client";

import { CalendarDays, MapPin, Navigation, Zap } from "lucide-react";
import Link from "next/link";
import { PosterArt } from "@/components/stage/poster-art";
import { QrCode } from "@/components/stage/qr-code";
import { Pill } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { formatDate, formatPrice, formatTime } from "@/lib/format";
import { googleMapsUrl } from "@/lib/maps/places";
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

  const { event, category, categories, categoryNames, totalPaise } = described;
  const used = Boolean(registration.checkedInAt);
  const gates = event.schedule[0];
  const map =
    event.lat !== undefined && event.lng !== undefined
      ? googleMapsUrl(event.lat, event.lng)
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${event.venue}, ${event.city}`,
        )}`;
  const entryType =
    categories.length > 1 ? "One ticket for all" : category.perCrew ? "Crew entry" : "Solo entry";
  const details: { label: string; value: string }[] = [
    { label: "Name on ticket", value: registration.displayName },
    { label: "Booking ID", value: code },
    { label: categories.length > 1 ? "Categories" : "Category", value: categoryNames },
    { label: "Entry", value: entryType },
    { label: "Amount paid", value: formatPrice(totalPaise) },
    {
      label: "Paid by",
      value: registration.utr ? `UPI, ref ending ${registration.utr.slice(-4)}` : "UPI",
    },
    { label: "Booked on", value: formatDate(registration.createdAt) },
    {
      label: used ? "Checked in" : "Doors open",
      value:
        used && registration.checkedInAt
          ? formatTime(registration.checkedInAt)
          : (gates?.time ?? formatTime(event.startsAt)),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 px-1">
        <Pill tone={used ? "neutral" : "success"} dot>
          {used ? "Checked in" : "Booking confirmed"}
        </Pill>
        <span className="text-muted text-xs">
          {categories.length > 1 ? `${categories.length} categories` : "1 ticket"}
        </span>
      </div>

      <article className="drop-shadow-[0_24px_40px_color-mix(in_srgb,var(--primary)_35%,transparent)]">
        <PosterArt
          art={event.art}
          ghost={event.shortName.split(" ")[0]}
          className="pass-face ticket-top rounded-t-[1.75rem] p-5 pb-7"
        >
          <div className="flex items-start gap-3.5">
            <PosterArt art={event.art} className="glass size-16 shrink-0 rounded-2xl" />
            <div className="min-w-0">
              <h2 className="display-title text-3xl">{event.name}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-[13px]">
                <CalendarDays aria-hidden className="size-3.5 shrink-0" />
                {formatDate(event.startsAt)} · {formatTime(event.startsAt)}
              </p>
              <p className="flex items-center gap-1.5 text-[13px]">
                <MapPin aria-hidden className="size-3.5 shrink-0" />
                <span>
                  {event.venue}, {event.city}
                </span>
              </p>
            </div>
          </div>
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <li key={c.id} className="glass rounded-full px-3 py-1 text-xs font-semibold">
                {c.name}
              </li>
            ))}
          </ul>
        </PosterArt>

        <div className="ticket-bottom bg-surface-raised relative flex flex-col items-center gap-3 rounded-b-[1.75rem] border-t border-dashed p-5 pt-6">
          {qr.status === "ready" ? (
            <div className="bg-paper rounded-3xl p-2">
              <QrCode
                value={qr.link}
                label={`QR code for ticket ${code}`}
                className={cn("w-full max-w-56", used && "opacity-40")}
              />
            </div>
          ) : (
            <div
              role={qr.status === "error" ? "alert" : "status"}
              className="rounded-card grid aspect-square w-full max-w-56 place-items-center border p-4 text-center text-[13px]"
            >
              {qr.status === "error" ? qr.message : "Getting your QR code…"}
            </div>
          )}
          <div className="text-center">
            <p className="display-name text-2xl">{registration.displayName}</p>
            <p className="text-muted font-mono text-xs tracking-widest">{code}</p>
          </div>
          <p className="text-muted text-center text-xs">
            {used
              ? "This ticket has been used."
              : "Show this QR at the gate. Turn your screen brightness up."}
          </p>
        </div>
      </article>

      <section aria-labelledby="booking-details" className="glass-card rounded-3xl p-4">
        <h3 id="booking-details" className="display-name mb-3 text-lg">
          Booking details
        </h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-[13px]">
          {details.map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="text-muted text-[11px] tracking-wider uppercase">{item.label}</dt>
              <dd className="mt-0.5 font-semibold break-words">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <a
          href={map}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({ variant: "secondary", block: true })}
        >
          <Navigation aria-hidden className="size-4.5" />
          Directions
        </a>
        <Link
          href={`/dancer/events/${event.slug}`}
          className={buttonClass({ variant: "secondary", block: true })}
        >
          <CalendarDays aria-hidden className="size-4.5" />
          Event details
        </Link>
      </div>

      <p className="text-muted text-center text-xs">
        A screenshot of a ticket works once. Keep your booking ID safe.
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
