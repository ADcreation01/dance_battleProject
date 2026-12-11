import type { Metadata } from "next";
import { Suspense } from "react";
import { EventsFromUrl } from "@/app/(site)/events/events-from-url";
import { EventsView } from "@/app/(site)/events/events-view";
import { getCatalogue } from "@/lib/data/catalogue-server";

export const metadata: Metadata = { title: "Events" };

// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

/** The app's Events tab. The same list as the public page, kept in the phone layout. */
export default async function Page() {
  const catalogue = await getCatalogue();
  return (
    <>
      <h1 className="display-title page-title mb-4 text-3xl">Events</h1>
      <Suspense fallback={<EventsView status="upcoming" inApp {...catalogue} />}>
        <EventsFromUrl inApp {...catalogue} />
      </Suspense>
    </>
  );
}
