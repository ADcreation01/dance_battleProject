import { Suspense } from "react";
import { Container } from "@/components/ui/section";
import { getCatalogue } from "@/lib/data/catalogue-server";
import { shareMeta } from "@/lib/site";
import { EventsFromUrl } from "./events-from-url";
import { EventsView } from "./events-view";

export const metadata = shareMeta(
  "Events",
  "Upcoming, live and past dance battles. Filter by city, style, month and format.",
);

// Read the database on every visit. A prebuilt copy cannot refresh on the Worker (its page cache
// is read-only), so it would stay as it was at build time and never show a new event. The Worker
// keeps each page for 5 seconds (custom-worker.js), so a crowd costs one read.
export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const catalogue = await getCatalogue();
  return (
    <Container className="py-5">
      <h1 className="display-title slide-up mb-4 text-4xl lg:text-6xl">
        <span className="text-gradient">Events</span>
      </h1>
      {/* The static page already holds the upcoming list, so search engines can read it. */}
      <Suspense fallback={<EventsView status="upcoming" {...catalogue} />}>
        <EventsFromUrl {...catalogue} />
      </Suspense>
    </Container>
  );
}
