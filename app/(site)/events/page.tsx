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
    <>
      <div className="stage-wash">
        <div aria-hidden className="stage-grid absolute inset-0 -z-10 opacity-50" />
        <Container className="pt-7 pb-6 lg:pt-12 lg:pb-8">
          <h1 className="display-title slide-up text-5xl leading-[0.95] lg:text-7xl">
            <span className="text-gradient">Events</span>
          </h1>
          <p className="text-muted rise-in mt-2 max-w-md text-[15px] leading-snug lg:text-lg">
            Upcoming, live and past dance battles. Find one near you.
          </p>
        </Container>
      </div>
      <Container className="pb-10">
        {/* The static page already holds the upcoming list, so search engines can read it. */}
        <Suspense fallback={<EventsView status="upcoming" {...catalogue} />}>
          <EventsFromUrl {...catalogue} />
        </Suspense>
      </Container>
    </>
  );
}
