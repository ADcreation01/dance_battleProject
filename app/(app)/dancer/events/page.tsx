import type { Metadata } from "next";
import { Suspense } from "react";
import { EventsFromUrl } from "@/app/(site)/events/events-from-url";
import { EventsView } from "@/app/(site)/events/events-view";
import { getCatalogue } from "@/lib/data/catalogue-server";

export const metadata: Metadata = { title: "Events" };

// Read the database on every visit. A prebuilt copy cannot refresh on the Worker (its page cache
// is read-only), so it would stay as it was at build time and never show a new event. The Worker
// keeps each page for 5 seconds (custom-worker.js), so a crowd costs one read.
export const dynamic = "force-dynamic";

/** The app's Events tab. The same list as the public page, inside the app's shell. */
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
