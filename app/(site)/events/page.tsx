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

// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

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
