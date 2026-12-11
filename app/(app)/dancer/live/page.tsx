import type { Metadata } from "next";
import Link from "next/link";
import { LiveCard } from "@/components/stage/live-card";
import { buttonClass } from "@/components/ui/button";
import { eventsByStatus } from "@/lib/data/catalogue";
import { getCatalogue } from "@/lib/data/catalogue-server";

export const metadata: Metadata = { title: "Live now" };

// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

/** The app's Live tab: every event running now, each opening its live view. */
export default async function Page() {
  const { events } = await getCatalogue();
  const live = eventsByStatus(events, "live");
  return (
    <>
      <h1 className="display-title page-title mb-4 text-3xl">Live now</h1>
      {live.length ? (
        <ul className="grid gap-3 wide:grid-cols-2 wide:xl:grid-cols-3">
          {live.map((event) => (
            <li key={event.id}>
              <LiveCard event={event} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-card bg-surface flex flex-col items-center gap-3 border px-4 py-8 text-center">
          <p className="text-muted">Nothing is live right now. See what is coming up.</p>
          <Link href="/dancer/events" className={buttonClass({ variant: "secondary", size: "sm" })}>
            Browse events
          </Link>
        </div>
      )}
    </>
  );
}
