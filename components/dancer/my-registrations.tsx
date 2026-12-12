"use client";

import Link from "next/link";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { useRegistrationList } from "@/lib/data/registrations";
import { describeRegistration } from "@/lib/mock/registrations";
import { RegistrationRow } from "./registration-row";

/** SHR-1: the registrations that still matter, on the home screen. */
export function MyRegistrations() {
  const catalogue = useCatalogue();
  const { list } = useRegistrationList();
  const upcoming = list.filter((r) => describeRegistration(r, catalogue)?.past === false);
  return (
    <section
      aria-labelledby="mine"
      className="flex flex-col gap-2.5 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3 wide:*:first:col-span-full"
    >
      <div className="flex min-h-11 items-center justify-between">
        <h2 id="mine" className="display-title text-[1.7rem]">
          My registrations
        </h2>
        <Link
          href="/dancer/tickets"
          className="bg-surface-raised flex min-h-11 min-w-11 items-center justify-center rounded-full px-4 text-[13px] font-semibold"
        >
          All tickets
        </Link>
      </div>
      {upcoming.length ? (
        upcoming.slice(0, 3).map((r) => <RegistrationRow key={r.id} registration={r} />)
      ) : (
        <p className="text-muted text-[13px]">
          You have not registered for anything yet. Pick an event below.
        </p>
      )}
    </section>
  );
}
