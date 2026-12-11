"use client";

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { Pill } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { useSession } from "@/lib/auth/session";
import { statusLabels, type EventStatus } from "@/lib/data/event-builder-rows";
import {
  fetchMyEvents,
  fetchOrganizerAccount,
  useOrganizerRead,
  type MyEvent,
} from "@/lib/data/event-builder";
import { formatDate } from "@/lib/format";
import { categoriesOf, events, type EventStatus as MockStatus } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";

const mockStatus: Record<MockStatus, EventStatus> = {
  live: "live",
  upcoming: "published",
  past: "done",
};

type Row = {
  id: string;
  title: string;
  startsAt: string | null;
  city: string;
  status: EventStatus;
  categories: number;
  registered: number;
};

/** SHR-1: the events this organizer runs, with the numbers that matter before opening one. */
export function EventList() {
  return hasSupabase ? <LiveEventList /> : <PreviewEventList />;
}

function PreviewEventList() {
  const { session } = useSession();
  const mine: Row[] = events
    .filter((event) => session?.ownedEventIds.includes(event.id))
    .map((event) => {
      const cats = categoriesOf(event.id);
      return {
        id: event.id,
        title: event.name,
        startsAt: event.startsAt,
        city: event.city,
        status: mockStatus[event.status],
        categories: cats.length,
        registered: cats.reduce((n, c) => n + c.capacity - c.seatsLeft, 0),
      };
    });
  return <Rows rows={mine} />;
}

function LiveEventList() {
  const { state } = useOrganizerRead(async (db, userId) => {
    const account = await fetchOrganizerAccount(db, userId);
    return account ? await fetchMyEvents(db, account.id) : null;
  });
  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") {
    return (
      <EmptyState title="We could not load your events">
        Check your connection and refresh the page.
      </EmptyState>
    );
  }
  if (state.data === null) {
    return (
      <EmptyState title="Your organizer account is not approved yet">
        You can create events once the Battlekrew team approves your account.
      </EmptyState>
    );
  }
  return <Rows rows={state.data satisfies MyEvent[]} />;
}

function Rows({ rows: mine }: { rows: Row[] }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="display-title page-title text-3xl">My events</h1>
        <Link href="/organizer/events/new" className={buttonClass({ size: "sm" })}>
          <Plus aria-hidden className="size-4" />
          New event
        </Link>
      </div>

      {mine.length ? (
        <ul className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3">
          {mine.map((event) => {
            const { categories, registered } = event;
            return (
              <li key={event.id}>
                <Link
                  href={
                    event.status === "draft"
                      ? `/organizer/events/new?draft=${event.id}`
                      : `/organizer/events/${event.id}`
                  }
                  className="rounded-card bg-surface card-lift tile-tint flex min-h-20 items-center gap-3 border p-3.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="display-name block truncate text-xl">{event.title}</span>
                    <span className="text-muted block text-xs">
                      {event.startsAt ? formatDate(event.startsAt) : "No date yet"}
                      {event.city ? ` · ${event.city}` : ""}
                    </span>
                    <span className="text-muted mt-1 block text-xs">
                      {categories} {categories === 1 ? "category" : "categories"} · {registered}{" "}
                      registered
                    </span>
                  </span>
                  <Pill tone={statusLabels[event.status].tone}>
                    {statusLabels[event.status].label}
                  </Pill>
                  <ChevronRight aria-hidden className="text-muted size-5" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title="No events yet"
          action={
            <Link href="/organizer/events/new" className={buttonClass()}>
              Create your first event
            </Link>
          }
        >
          Drafts and published events show here.
        </EmptyState>
      )}
    </div>
  );
}
