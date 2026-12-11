"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { useRegistrationList } from "@/lib/data/registrations";
import { describeRegistration } from "@/lib/mock/registrations";
import { RegistrationRow } from "./registration-row";

/** TIX-1: every registration, newest first, split into coming up and finished. */
export function TicketList() {
  const catalogue = useCatalogue();
  const { ready, list: all } = useRegistrationList();
  if (!ready || !catalogue.ready) return <PageSkeleton />;
  const upcoming = all.filter((r) => describeRegistration(r, catalogue)?.past === false);
  const past = all.filter((r) => describeRegistration(r, catalogue)?.past);

  if (all.length === 0) {
    return (
      <EmptyState
        title="No registrations yet"
        action={
          <Link href="/dancer/events" className={buttonClass()}>
            Find an event
          </Link>
        }
      >
        Register for a battle and your ticket will wait for you here.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-labelledby="coming-up"
        className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:*:first:col-span-full"
      >
        <h2 id="coming-up" className="display-name text-lg">
          Coming up
        </h2>
        {upcoming.length ? (
          upcoming.map((r) => <RegistrationRow key={r.id} registration={r} />)
        ) : (
          <p className="text-muted text-[13px]">
            Nothing coming up.{" "}
            <Link href="/dancer/events" className="text-accent font-semibold">
              Find an event
            </Link>
          </p>
        )}
      </section>
      {past.length > 0 && (
        <section
          aria-labelledby="past"
          className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:*:first:col-span-full"
        >
          <h2 id="past" className="display-name text-lg">
            Past
          </h2>
          {past.map((r) => (
            <RegistrationRow key={r.id} registration={r} />
          ))}
        </section>
      )}
    </div>
  );
}
