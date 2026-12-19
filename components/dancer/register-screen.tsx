"use client";

import Link from "next/link";
import { useState } from "react";
import { RegisterForm } from "@/components/dancer/register-form";
import { PageHeader } from "@/components/layout/page-header";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { salesState, whenLabel } from "@/lib/events/sales";

/** REG-1: finds the event and its open categories, then shows the form. */
export function RegisterScreen({ slug, chosen }: { slug: string; chosen?: string }) {
  const { ready, failed, findEventBySlug, categoriesOf } = useCatalogue();
  const [now] = useState(() => Date.now());
  if (!ready) return <PageSkeleton />;

  const event = findEventBySlug(slug);
  if (!event) {
    return (
      <EmptyState
        title={failed ? "We could not load events" : "Event not found"}
        action={
          <Link href="/dancer/events" className={buttonClass({ variant: "secondary" })}>
            See all events
          </Link>
        }
      >
        {failed
          ? "Check your connection and refresh the page."
          : "This event may have been removed."}
      </EmptyState>
    );
  }

  const categories = categoriesOf(event.id);
  const open = categories.filter((c) => c.seatsLeft > 0 && Date.parse(c.closesAt) > now);
  const sales = salesState(event, now);

  if (sales !== "open" || open.length === 0) {
    return (
      <EmptyState
        title={sales === "not_open" ? "Tickets are not on sale yet" : "Registration is closed"}
        action={
          <Link
            href={`/dancer/events/${event.slug}`}
            className={buttonClass({ variant: "secondary" })}
          >
            Back to the event
          </Link>
        }
      >
        {sales === "not_open" && event.ticketsOpenAt
          ? `Tickets open on ${whenLabel(event.ticketsOpenAt)}. Come back then.`
          : event.status === "past"
            ? "This event has finished."
            : sales === "closed"
              ? "Ticket sales for this event have closed."
              : "Every category is full or closed. Check the event page for updates."}
      </EmptyState>
    );
  }

  // Tick a category only when the person picked one on the event page, or when there is just one
  // to compete in. Otherwise start with none ticked, so nobody pays for a category by accident.
  // With only an audience ticket on sale the form switches to it by itself.
  const competing = open.filter((c) => c.format !== "audience");
  const initial =
    open.find((c) => c.id === chosen) ??
    (competing.length === 1 ? competing[0] : competing.length === 0 ? open[0] : undefined);
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Register" backHref={`/dancer/events/${event.slug}`} />
      <RegisterForm event={event} categories={categories} initialCategoryId={initial?.id ?? ""} />
    </div>
  );
}
