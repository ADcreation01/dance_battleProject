import { CalendarDays, ChevronLeft, MapPin, ShieldCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PosterArt } from "@/components/stage/poster-art";
import { Podium } from "@/components/stage/podium";
import { Avatar } from "@/components/ui/avatar";
import { LiveBadge, Pill } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { Container, Section } from "@/components/ui/section";
import { ShareButton } from "@/components/ui/share-button";
import { formatDate, formatDayMonth, formatPrice, formatTime } from "@/lib/format";
import { lowestPrice } from "@/lib/data/catalogue";
import { getCatalogue } from "@/lib/data/catalogue-server";
import { events as sampleEvents, type MockCategory, type MockEvent } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";
import { boards } from "@/lib/mock/show";
import { shareMeta } from "@/lib/site";
import { cn } from "@/lib/utils";
import { RegisterForm } from "./register-form";

// With the database, event pages are made on the first visit and refreshed every few seconds.
// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

export function generateStaticParams() {
  return hasSupabase ? [] : sampleEvents.map((event) => ({ slug: event.slug }));
}

export async function generateMetadata({ params }: PageProps<"/event/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { events } = await getCatalogue();
  const event = events.find((e) => e.slug === slug);
  if (!event) return {};
  return shareMeta(event.name, `${formatDate(event.startsAt)} · ${event.venue}, ${event.city}`);
}

function SeatsLeft({ category }: { category: MockCategory }) {
  const { seatsLeft, capacity } = category;
  if (seatsLeft === 0) return <span className="text-danger">Full</span>;
  return (
    <span className={seatsLeft <= capacity * 0.2 ? "text-warning" : "text-success"}>
      {seatsLeft} of {capacity} left
    </span>
  );
}

function CategoryCard({ category, past }: { category: MockCategory; past: boolean }) {
  // The tournament and rank pages for database events arrive with the live screens.
  const showLinks = !hasSupabase;
  return (
    <li className="rounded-card bg-surface card-lift reveal-on-scroll flex flex-col border p-3.5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="display-name text-lg">{category.name}</h3>
        {!past && (
          <p className="display-name text-lg whitespace-nowrap">
            {formatPrice(category.pricePaise)}
            {category.perCrew && <span className="text-muted text-xs"> / crew</span>}
          </p>
        )}
      </div>
      <p className="text-muted text-xs">{category.about}</p>
      {!past && (
        <p className="mt-1 flex flex-wrap justify-between gap-2 text-xs">
          <SeatsLeft category={category} />
          <span className="text-muted">Closes {formatDayMonth(category.closesAt)}</span>
        </p>
      )}
      {showLinks && (
        <div className="mt-2 flex gap-4 border-t pt-1 text-[13px] font-semibold">
          <Link href={`/flow/${category.id}`} className="text-accent flex min-h-11 items-center">
            Tournament flow
          </Link>
          <Link
            href={`/leaderboard/${category.id}`}
            className="text-accent flex min-h-11 min-w-11 items-center"
          >
            Ranks
          </Link>
        </div>
      )}
    </li>
  );
}

function Champions({
  event,
  categories,
}: {
  event: MockEvent;
  categories: readonly MockCategory[];
}) {
  const finished = categories
    .filter((c) => c.eventId === event.id)
    .filter((c) => boards[c.id]?.kind === "final");
  return (
    <Section title="Champions">
      {finished.length ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {finished.map((category) => (
            <li key={category.id} className="rounded-card bg-surface border p-3.5 pb-0">
              <h3 className="display-name mb-3 text-lg">{category.name}</h3>
              <Podium rows={boards[category.id]!.rows} unit={boards[category.id]!.unit} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Results have not been published yet.</p>
      )}
    </Section>
  );
}

export default async function EventPage({ params }: PageProps<"/event/[slug]">) {
  const { slug } = await params;
  const { events, categories } = await getCatalogue();
  const event = events.find((e) => e.slug === slug);
  if (!event) notFound();

  const list = categories.filter((c) => c.eventId === event.id);
  const past = event.status === "past";
  const from = lowestPrice(categories, event.id);
  const canRegister = !past && list.some((c) => c.seatsLeft > 0);
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${event.venue}, ${event.city}`,
  )}`;

  return (
    <>
      <PosterArt art={event.art} ghost={event.shortName} className="min-h-64 lg:min-h-80">
        <Container className="pb-5">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {event.status === "live" && <LiveBadge />}
            {past && <Pill>Finished</Pill>}
            {event.styles.map((style) => (
              <Pill key={style}>{style}</Pill>
            ))}
          </div>
          <h1 className="display-title slide-up text-5xl lg:text-8xl">{event.name}</h1>
        </Container>
      </PosterArt>

      <Container>
        <div className="flex items-center gap-2 py-2">
          <Link
            href="/events"
            className="text-muted flex min-h-11 items-center gap-1 text-[13px] font-semibold"
          >
            <ChevronLeft aria-hidden className="size-4" /> All events
          </Link>
          <span className="flex-1" />
          <ShareButton title={event.name} />
        </div>

        <ul className="flex flex-col gap-1.5 text-[13px]">
          <li className="flex items-center gap-2.5">
            <CalendarDays aria-hidden className="text-accent size-4.5 shrink-0" />
            {formatDate(event.startsAt)} · {formatTime(event.startsAt)} to{" "}
            {formatTime(event.endsAt)}
          </li>
          <li className="flex items-center gap-2.5">
            <MapPin aria-hidden className="text-accent size-4.5 shrink-0" />
            <a
              href={map}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center underline"
            >
              {event.venue}, {event.city} (map)
            </a>
          </li>
          <li className="flex items-center gap-2.5">
            <Users aria-hidden className="text-accent size-4.5 shrink-0" />
            By {event.organizer.name}
            {event.organizer.verified && (
              <>
                <ShieldCheck aria-hidden className="text-gold size-4 shrink-0" />
                <span className="sr-only">Verified organizer</span>
              </>
            )}
          </li>
        </ul>

        {event.status === "live" && (
          <Link
            href={`/live/${event.id}`}
            className={cn(buttonClass({ block: true }), "mt-4 sm:w-auto")}
          >
            Watch live
          </Link>
        )}

        <div className={cn(canRegister && "lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8")}>
          <div>
            {past && <Champions event={event} categories={categories} />}

            <Section title="Categories">
              {list.length ? (
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((category) => (
                    <CategoryCard key={category.id} category={category} past={past} />
                  ))}
                </ul>
              ) : (
                <p className="text-muted">Categories will be announced soon.</p>
              )}
            </Section>

            {event.judges.length > 0 && (
              <Section title="Judges">
                <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  {event.judges.map((judge) => (
                    <li key={judge.name}>
                      <LinkRow
                        href={`/profile/${judge.handle}`}
                        leading={<Avatar name={judge.name} ring="gold" />}
                        title={judge.name}
                        note={judge.specialty}
                      />
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {event.schedule.length > 0 && (
              <Section title="Schedule">
                <ol className="rounded-card bg-surface divide-y border">
                  {event.schedule.map((item) => (
                    <li key={item.time} className="flex gap-4 px-3.5 py-3">
                      <span className="text-accent w-12 shrink-0 font-mono text-xs leading-5">
                        {item.time}
                      </span>
                      {item.label}
                    </li>
                  ))}
                </ol>
              </Section>
            )}
          </div>

          {canRegister && (
            <aside className="mt-7">
              <RegisterForm slug={event.slug} categories={list} />
            </aside>
          )}
        </div>
      </Container>

      {canRegister && from !== null && (
        <div className="bg-background/95 sticky bottom-0 z-20 mt-6 flex items-center gap-4 border-t px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur lg:hidden">
          <p className="text-muted text-xs">
            From
            <span className="display-name text-foreground block text-2xl">{formatPrice(from)}</span>
          </p>
          <a href="#register" className={cn(buttonClass(), "flex-1")}>
            Register now
          </a>
        </div>
      )}
    </>
  );
}
