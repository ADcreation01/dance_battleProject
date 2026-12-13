import { CalendarDays, ChevronLeft, MapPin, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { PosterArt } from "@/components/stage/poster-art";
import { Podium } from "@/components/stage/podium";
import { Avatar } from "@/components/ui/avatar";
import { LiveBadge, Pill } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { Container, Section } from "@/components/ui/section";
import { ShareButton } from "@/components/ui/share-button";
import { formatDate, formatDayMonth, formatPrice, formatTime } from "@/lib/format";
import { googleMapsUrl } from "@/lib/maps/places";
import { lowestPrice } from "@/lib/data/catalogue";
import { socialLinks } from "@/lib/events/judge-profile";
import { explainJudging, prizeList } from "@/lib/events/judging-text";
import { templates } from "@/lib/events/templates";
import type { MockCategory, MockEvent } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";
import { boards } from "@/lib/mock/show";
import { cn } from "@/lib/utils";
import { actionLabel } from "./action-label";
import { RegisterForm } from "./register-form";

/** The round tile behind each icon in the event facts. */
const icon = "text-accent bg-surface-raised box-content size-4.5 shrink-0 rounded-full p-2";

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
    <li className="bg-surface card-lift reveal-on-scroll flex flex-col rounded-3xl border p-4">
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

/** EVT-1: a judge the organizer listed, with the details they entered. */
function JudgeCard({ judge }: { judge: MockEvent["judges"][number] }) {
  const links = socialLinks(judge.socials ?? {});
  return (
    <article className="bg-surface flex h-full gap-3 rounded-3xl border p-4">
      <Avatar name={judge.name} ring="gold" size="lg" src={judge.imageUrl ?? null} />
      <div className="min-w-0 flex-1">
        <h3 className="display-name text-lg leading-tight">{judge.name}</h3>
        <p className="text-accent text-xs font-semibold">{judge.specialty}</p>
        {judge.achievement && <p className="mt-1 text-[13px] font-semibold">{judge.achievement}</p>}
        {judge.about && (
          <p className="text-muted mt-1 text-[13px] whitespace-pre-line">{judge.about}</p>
        )}
        {links.length > 0 && (
          <ul
            aria-label={`${judge.name} on social media`}
            className="mt-1.5 flex flex-wrap gap-x-4"
          >
            {links.map((link) => (
              <li key={link.kind}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${judge.name} on ${link.label}`}
                  className="text-accent flex min-h-11 items-center text-[13px] font-semibold"
                >
                  {link.label}
                  <span className="text-muted ml-1 font-normal">{link.text}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

/** EVT-2: what the judges do in each category, in plain English, plus the organizer's own note. */
function HowJudged({ categories, inApp }: { categories: readonly MockCategory[]; inApp: boolean }) {
  const items = categories
    .filter((c) => c.format !== "audience")
    .map((c) => {
      const t = templates[c.format];
      const facts = c.judging ?? {
        method: t.method,
        rounds: t.rounds,
        judges: t.judges,
        criteria: t.criteria,
        note: "",
        prizes: [],
      };
      return {
        category: c,
        lines: explainJudging({ format: c.format, ...facts }),
        note: facts.note,
        prizes: prizeList(facts.prizes),
      };
    })
    .filter((item) => item.lines.length > 0);
  if (!items.length) return null;
  return (
    <Section title="How it is judged">
      <ul className={cn("grid gap-3", inApp ? "wide:grid-cols-2" : "sm:grid-cols-2")}>
        {items.map(({ category, lines, note, prizes }) => (
          <li key={category.id} className="bg-surface rounded-3xl border p-4">
            <h3 className="display-name text-lg">{category.name}</h3>
            <ul className="text-muted mt-1.5 list-disc space-y-1 pl-4 text-[13px]">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {prizes.length > 0 && (
              <div className="mt-2.5 border-t pt-2.5">
                <h4 className="text-gold text-[11px] font-bold tracking-wider">WINNER PRIZES</h4>
                <dl className="mt-1 text-[13px]">
                  {prizes.map(({ place, prize }) => (
                    <div key={place} className="flex gap-2 py-0.5">
                      <dt className="text-muted w-20 shrink-0">{place}</dt>
                      <dd className="font-semibold">{prize}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {note && (
              <p className="mt-2.5 border-t pt-2.5 text-[13px] whitespace-pre-line">{note}</p>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Champions({
  event,
  categories,
  inApp,
}: {
  event: MockEvent;
  categories: readonly MockCategory[];
  inApp: boolean;
}) {
  const finished = categories
    .filter((c) => c.eventId === event.id)
    .filter((c) => boards[c.id]?.kind === "final");
  return (
    <Section title="Champions">
      {finished.length ? (
        <ul className={cn("grid gap-4", inApp ? "wide:grid-cols-2" : "sm:grid-cols-2")}>
          {finished.map((category) => (
            <li key={category.id} className="bg-surface rounded-3xl border p-4 pb-0">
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

/**
 * One event. `inApp` is the app's version, which follows the person's phone or full view; the public
 * website always spreads out on a laptop.
 */
export function EventDetail({
  event,
  categories,
  inApp = false,
}: {
  event: MockEvent;
  categories: readonly MockCategory[];
  inApp?: boolean;
}) {
  const Wrap = inApp ? PhoneWrap : Container;
  const list = categories.filter((c) => c.eventId === event.id);
  const past = event.status === "past";
  const from = lowestPrice(categories, event.id);
  const canRegister = !past && list.some((c) => c.seatsLeft > 0);
  // The pin the organizer picked; older events fall back to a search by venue name.
  const map =
    event.lat !== undefined && event.lng !== undefined
      ? googleMapsUrl(event.lat, event.lng)
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${event.venue}, ${event.city}`,
        )}`;

  return (
    <>
      <PosterArt
        art={event.art}
        ghost={event.shortName}
        className={
          inApp
            ? "wide:lg:-mx-10 -mx-4.5 -mt-3 min-h-60 rounded-b-[2rem]"
            : "min-h-72 rounded-b-[2rem] lg:min-h-80"
        }
      >
        <Wrap className={inApp ? "wide:lg:px-10 px-4.5 pb-5" : "pb-5"}>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {event.status === "live" && <LiveBadge />}
            {past && <Pill>Finished</Pill>}
            {event.styles.map((style) => (
              <Pill key={style}>{style}</Pill>
            ))}
          </div>
          <h1
            className={cn(
              "display-title slide-up text-5xl",
              inApp ? "wide:text-6xl" : "lg:text-8xl",
            )}
          >
            {event.name}
          </h1>
        </Wrap>
      </PosterArt>

      <Wrap>
        <div className="flex items-center gap-2 py-2">
          <Link
            href={inApp ? "/dancer/events" : "/events"}
            className="bg-surface-raised flex min-h-11 items-center gap-1 rounded-full py-1 pr-4 pl-2 text-[13px] font-semibold"
          >
            <ChevronLeft aria-hidden className="size-4" /> All events
          </Link>
          <span className="flex-1" />
          <ShareButton title={event.name} path={`/event/${event.slug}`} />
        </div>

        <ul className="bg-surface mt-1 flex flex-col gap-1 rounded-3xl border p-3 text-sm">
          <li className="flex items-center gap-3">
            <CalendarDays aria-hidden className={icon} />
            {formatDate(event.startsAt)} · {formatTime(event.startsAt)} to{" "}
            {formatTime(event.endsAt)}
          </li>
          <li className="flex items-center gap-3">
            <MapPin aria-hidden className={icon} />
            <a
              href={map}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center underline"
            >
              {event.venue}, {event.city} (map)
            </a>
          </li>
          <li className="flex items-center gap-3">
            <Users aria-hidden className={icon} />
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
            className={cn(
              buttonClass({ block: true }),
              "mt-4 h-14 rounded-full text-base sm:w-auto sm:px-8",
            )}
          >
            Watch live
          </Link>
        )}

        <div
          className={cn(
            canRegister && !inApp && "lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8",
          )}
        >
          <div>
            {past && <Champions event={event} categories={categories} inApp={inApp} />}

            <Section title="Categories">
              {list.length ? (
                <ul
                  className={cn(
                    "grid gap-3",
                    inApp
                      ? "wide:grid-cols-2 wide:xl:grid-cols-3"
                      : "sm:grid-cols-2 xl:grid-cols-3",
                  )}
                >
                  {list.map((category) => (
                    <CategoryCard key={category.id} category={category} past={past} />
                  ))}
                </ul>
              ) : (
                <p className="text-muted">Categories will be announced soon.</p>
              )}
            </Section>

            <HowJudged categories={list} inApp={inApp} />

            {event.judges.length > 0 && (
              <Section title="Judges">
                <ul
                  className={cn(
                    "grid gap-2.5",
                    inApp
                      ? "wide:grid-cols-2 wide:xl:grid-cols-3"
                      : "sm:grid-cols-2 xl:grid-cols-3",
                  )}
                >
                  {event.judges.map((judge) => (
                    <li key={judge.name}>
                      {!judge.handle ? (
                        <JudgeCard judge={judge} />
                      ) : (
                        <LinkRow
                          href={`/profile/${judge.handle}`}
                          leading={<Avatar name={judge.name} ring="gold" />}
                          title={judge.name}
                          note={judge.specialty}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {event.schedule.length > 0 && (
              <Section title="Schedule">
                <ol className="bg-surface divide-y overflow-hidden rounded-3xl border">
                  {event.schedule.map((item) => (
                    <li key={item.time} className="flex gap-4 px-4 py-3.5">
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
              <RegisterForm slug={event.slug} categories={list} sticky={!inApp} />
            </aside>
          )}
        </div>
      </Wrap>

      {canRegister && from !== null && (
        <div
          className={cn(
            "bg-background/95 sticky bottom-0 z-20 mt-6 flex items-center gap-4 rounded-t-3xl border-t px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur",
            inApp ? "wide:lg:-mx-10 wide:lg:px-10 -mx-4.5 -mb-3" : "lg:hidden",
          )}
        >
          <p className="text-muted text-xs">
            From
            <span className="display-name text-foreground block text-2xl">{formatPrice(from)}</span>
          </p>
          <a href="#register" className={cn(buttonClass(), "h-13 flex-1 rounded-full")}>
            {actionLabel(list.every((c) => c.format === "audience"))}
          </a>
        </div>
      )}
    </>
  );
}

function PhoneWrap(props: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} />;
}
