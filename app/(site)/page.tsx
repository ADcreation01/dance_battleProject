import { Clock } from "lucide-react";
import Link from "next/link";
import { EventCard, PastEventCard } from "@/components/stage/event-card";
import { LiveCard } from "@/components/stage/live-card";
import { LiveBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { Container, Section } from "@/components/ui/section";
import { formatDayMonth, formatTime } from "@/lib/format";
import { eventsByStatus, lowestPrice } from "@/lib/data/catalogue";
import { getCatalogue } from "@/lib/data/catalogue-server";
import { shareMeta } from "@/lib/site";

export const metadata = shareMeta(
  "Dance battles, live",
  "Find upcoming dance battles, watch brackets live and see the results. No account needed.",
);

// Read the database on every visit. A prebuilt copy cannot refresh on the Worker (its page cache
// is read-only), so it would stay as it was at build time and never show a new event. The Worker
// keeps each page for 5 seconds (custom-worker.js), so a crowd costs one read.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { events, categories } = await getCatalogue();
  const live = eventsByStatus(events, "live");
  const upcoming = eventsByStatus(events, "upcoming");
  const past = eventsByStatus(events, "past").slice(0, 6);
  const next = upcoming[0];

  return (
    <>
      <div className="stage-wash">
        <div aria-hidden className="stage-grid absolute inset-0 -z-10 opacity-50" />
        <Container className="pt-8 pb-10 lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-10 lg:py-20">
          <div>
            {live.length > 0 && (
              <p className="bg-surface/70 mb-4 inline-flex min-h-9 items-center gap-2 rounded-full border py-1 pr-4 pl-1.5 text-xs backdrop-blur">
                <LiveBadge />
                {live.length === 1 ? "1 event is running now" : `${live.length} events running now`}
              </p>
            )}
            <h1 className="display-title slide-up text-[3.25rem] leading-[0.92] sm:text-7xl lg:text-8xl">
              Find your next battle. <span className="text-gradient">Watch it live.</span>
            </h1>
            <p className="text-muted rise-in mt-4 max-w-lg text-base leading-snug [animation-delay:120ms] lg:text-lg">
              Upcoming dance battles, live brackets and results. Sign up only when you register.
            </p>
            <div className="rise-in mt-6 flex flex-wrap gap-2.5 [animation-delay:220ms]">
              <Link href="/events" className={`${buttonClass()} h-14 rounded-full px-7 text-base`}>
                Browse events
              </Link>
              <Link
                href="/for-organizers"
                className={`${buttonClass({ variant: "secondary" })} h-14 rounded-full px-7 text-base`}
              >
                I run events
              </Link>
            </div>
          </div>
          <div className="rise-in hidden flex-col gap-3 [animation-delay:300ms] lg:flex">
            {live.slice(0, 1).map((event) => (
              <LiveCard key={event.id} event={event} />
            ))}
            {next && (
              <LinkRow
                href={`/event/${next.slug}`}
                title={`Register for ${next.name}`}
                note={`${formatDayMonth(next.startsAt)} · ${next.city}`}
              />
            )}
          </div>
        </Container>
      </div>

      <Container className="pb-4">
        <Section title="Live now">
          <div className="grid gap-3 sm:grid-cols-2">
            {live.map((event) => (
              <LiveCard key={event.id} event={event} />
            ))}
            {next && (
              <LinkRow
                href={`/event/${next.slug}`}
                leading={<Clock aria-hidden className="text-accent size-5 shrink-0" />}
                title={`Next up: ${next.name}`}
                note={`${formatDayMonth(next.startsAt)} · ${formatTime(next.startsAt)}`}
              />
            )}
          </div>
        </Section>

        {/* Upcoming events: a swipe row on a phone, a grid from tablet up. */}
        <Section title="Upcoming" action={{ href: "/events", label: "All events" }}>
          {upcoming.length ? (
            <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
              {upcoming.slice(0, 4).map((event) => (
                <li key={event.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
                  <EventCard event={event} from={lowestPrice(categories, event.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">No events announced yet. Check back soon.</p>
          )}
        </Section>

        <Section title="Recent results" action={{ href: "/events?tab=past", label: "Past events" }}>
          {past.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {past.map((event) => (
                <li key={event.id} className="reveal-on-scroll">
                  <PastEventCard event={event} categories={categories} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Results appear here after the first event.</p>
          )}
        </Section>
      </Container>

      <Container className="mt-10 mb-8">
        <div className="art-primary flex flex-col items-start gap-4 overflow-hidden rounded-3xl border p-6 lg:p-10">
          <h2 className="display-title reveal-on-scroll text-4xl lg:text-5xl">Running a battle?</h2>
          <p className="max-w-xl">
            Registrations, UPI payment approval, QR entry, a one-tap judge app, brackets and
            projector screens in one place.
          </p>
          <Link
            href="/for-organizers"
            className={`${buttonClass()} h-14 rounded-full px-7 text-base`}
          >
            See organizer tools
          </Link>
        </div>
      </Container>
    </>
  );
}
