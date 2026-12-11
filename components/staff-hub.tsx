"use client";

import { ChevronRight, CreditCard, Play, ScanLine } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/states";
import { can, type EventTool } from "@/lib/auth/access";
import { useSession } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { events } from "@/lib/mock/data";
import { usePayments } from "@/lib/mock/payments-store";

const tools: {
  tool: EventTool;
  label: string;
  about: string;
  icon: typeof Play;
  href: (eventId: string) => string;
}[] = [
  {
    tool: "payments",
    label: "Approve payments",
    about: "Screenshot, UTR and amount",
    icon: CreditCard,
    href: (id) => `/organizer/events/${id}/payments`,
  },
  {
    tool: "gate",
    label: "Gate scanner",
    about: "Scan tickets at the door",
    icon: ScanLine,
    href: (id) => `/gate/${id}`,
  },
  {
    tool: "control",
    label: "Run of show",
    about: "Start battles, timers and auditions",
    icon: Play,
    href: (id) => `/control/${id}`,
  },
];

/** EVT-4: the events this person helps at, with only the tools their staff role allows. */
export function StaffHub() {
  const { session } = useSession();
  const { pending } = usePayments();
  const mine = events
    .map((event) => ({
      event,
      allowed: tools.filter(({ tool }) => can(session, { tool, eventId: event.id })),
    }))
    .filter((row) => row.allowed.length > 0);

  return (
    <div className="flex flex-col gap-3.5">
      <PageHeader title="Your shifts" backHref="/dancer" />
      {mine.length ? (
        mine.map(({ event, allowed }) => (
          <section
            key={event.id}
            aria-label={event.name}
            className="flex flex-col gap-2 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:*:first:col-span-full"
          >
            <div>
              <h2 className="display-name text-xl">{event.name}</h2>
              <p className="text-muted text-xs">
                {formatDate(event.startsAt)} · {event.venue}
              </p>
            </div>
            {allowed.map(({ tool, label, about, icon: Icon, href }) => (
              <Link
                key={tool}
                href={href(event.id)}
                className="rounded-control bg-surface flex min-h-16 items-center gap-3 border px-3.5"
              >
                <Icon aria-hidden className="text-accent size-5.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{label}</span>
                  <span className="text-muted block text-xs">
                    {tool === "payments" && event.id === "winter-clash"
                      ? `${pending.length} waiting for an answer`
                      : about}
                  </span>
                </span>
                <ChevronRight aria-hidden className="text-muted size-5" />
              </Link>
            ))}
          </section>
        ))
      ) : (
        <EmptyState title="No shifts yet">
          When an organizer adds you as staff for an event, its tools show here.
        </EmptyState>
      )}
    </div>
  );
}
