"use client";

import Link from "next/link";
import { PosterArt } from "@/components/stage/poster-art";
import { Pill } from "@/components/ui/badge";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { formatDayMonth } from "@/lib/format";
import {
  describeRegistration,
  type Registration,
  type RegistrationStatus,
} from "@/lib/mock/registrations";
import { cn } from "@/lib/utils";

const statuses: Record<
  RegistrationStatus,
  { label: string; tone: "warning" | "success" | "danger" | "neutral" }
> = {
  pending_payment: { label: "Pay now", tone: "warning" },
  pending_review: { label: "In review", tone: "warning" },
  approved: { label: "Ticket ready", tone: "success" },
  rejected: { label: "Payment rejected", tone: "danger" },
};

export function StatusPill({ status }: { status: RegistrationStatus }) {
  const { label, tone } = statuses[status];
  return (
    <Pill tone={tone} dot>
      {label}
    </Pill>
  );
}

/** Where a registration leads: the ticket once approved, otherwise its payment status. */
export const registrationHref = (registration: Registration) =>
  registration.status === "approved"
    ? `/dancer/tickets/${registration.id}`
    : `/dancer/entries/${registration.id}`;

/** One registration in a list. */
export function RegistrationRow({ registration }: { registration: Registration }) {
  const catalogue = useCatalogue();
  const described = describeRegistration(registration, catalogue);
  if (!described) return null;
  const { event, categoryNames, past } = described;
  return (
    <Link
      href={registrationHref(registration)}
      className={cn(
        "rounded-card bg-surface card-lift flex min-h-20 items-center gap-3.5 border p-3.5",
        past && "opacity-75",
      )}
    >
      <PosterArt
        art={event.art}
        className={cn("size-14 shrink-0 rounded-2xl", past && "grayscale")}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{event.name}</span>
        <span className="text-muted block text-xs">
          {categoryNames} · {formatDayMonth(event.startsAt)}
        </span>
        <span className="mt-1.5 block">
          {past ? (
            <Pill tone={registration.result === "1st" ? "gold" : "neutral"}>
              {registration.result ?? "Used"}
            </Pill>
          ) : (
            <StatusPill status={registration.status} />
          )}
        </span>
      </span>
    </Link>
  );
}
