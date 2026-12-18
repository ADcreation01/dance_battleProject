import {
  Award,
  Check,
  CalendarDays,
  ChevronLeft,
  ExternalLink,
  Gavel,
  MapPin,
  ShieldCheck,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import { PosterArt } from "@/components/stage/poster-art";
import { Podium } from "@/components/stage/podium";
import { Avatar } from "@/components/ui/avatar";
import { LiveBadge, Pill } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Container, Section } from "@/components/ui/section";
import { ShareButton } from "@/components/ui/share-button";
import { formatDate, formatPrice, formatTime } from "@/lib/format";
import { googleMapsUrl } from "@/lib/maps/places";
import { lowestPrice } from "@/lib/data/catalogue";
import type { CategoryChampions } from "@/lib/data/champions-rows";
import { socialLinks } from "@/lib/events/judge-profile";
import { groupByStyle } from "@/lib/events/styles";
import { salesNoteNow, salesStateNow, whenLabel } from "@/lib/events/sales";
import { explainJudging, prizeList } from "@/lib/events/judging-text";
import { templates } from "@/lib/events/templates";
import type { MockCategory, MockEvent } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";
import { boards } from "@/lib/mock/show";
import { cn } from "@/lib/utils";
import { PassFrame, PickerProvider, StickyBar } from "./picker";
import { RegisterForm } from "./register-form";

/** The gradient tile behind each icon in the event facts. */
const icon =
  "from-primary to-primary-deep text-primary-foreground box-content size-4.5 shrink-0 rounded-2xl bg-linear-to-br p-2.5";

function SeatsLeft({ category }: { category: MockCategory }) {
  const { seatsLeft, capacity } = category;
  if (seatsLeft === 0) return <span className="text-danger">Full</span>;
  return (
    <span className={seatsLeft <= capacity * 0.2 ? "text-warning" : "text-success"}>
      {seatsLeft} of {capacity} left
    </span>
  );
}

function CategoryCard({
  category,
  past,
  selectable,
}: {
  category: MockCategory;
  past: boolean;
  selectable: boolean;
}) {
  // The tournament and rank pages for database events arrive with the live screens.
  const showLinks = !hasSupabase;
  const audience = category.format === "audience";
  const taken = Math.max(0, category.capacity - category.seatsLeft);
  const filled =
    category.capacity > 0 ? Math.min(100, Math.round((taken / category.capacity) * 100)) : 0;
  const low = category.seatsLeft > 0 && category.seatsLeft <= category.capacity * 0.2;
  const StubIcon = audience ? Ticket : Trophy;
  const card = (
    <div
      className="coupon-x glass-card flex h-full rounded-3xl"
      style={{ "--cut": "calc(100% - 7.75rem)" } as React.CSSProperties}
    >
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <h3 className="display-name text-xl">{category.name}</h3>
        <p className="text-muted mt-0.5 text-xs">{category.about}</p>
        {!past && (
          <div className="mt-3">
            <div aria-hidden className="bg-foreground/10 h-1.5 overflow-hidden rounded-full">
              <div
                className={cn(
                  "h-full rounded-full",
                  category.seatsLeft === 0
                    ? "bg-danger"
                    : low
                      ? "bg-warning"
                      : "from-primary to-accent bg-linear-to-r",
                )}
                style={{ width: `${filled}%` }}
              />
            </div>
            <p className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs">
              <SeatsLeft category={category} />
              <span className="text-muted">Closes {whenLabel(category.closesAt)}</span>
            </p>
          </div>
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
      </div>
      <div className="bg-primary/10 group-data-[picked=true]:bg-primary/35 flex w-31 shrink-0 flex-col items-center justify-center gap-1 border-l border-dashed px-2 text-center transition-colors">
        <StubIcon aria-hidden className="text-accent size-5 group-data-[picked=true]:hidden" />
        <Check
          aria-hidden
          className="text-foreground hidden size-5 group-data-[picked=true]:block"
        />
        {!past ? (
          <>
            <p className="display-name text-2xl whitespace-nowrap">
              {formatPrice(category.pricePaise)}
            </p>
            <p className="text-muted text-[11px]">
              {category.perCrew ? "per crew" : audience ? "to watch" : "per entry"}
            </p>
          </>
        ) : (
          <p className="text-muted text-[11px]">Finished</p>
        )}
      </div>
    </div>
  );
  if (!selectable) return <li className="card-lift reveal-on-scroll">{card}</li>;
  return (
    <PassFrame id={category.id} name={category.name}>
      {card}
    </PassFrame>
  );
}

/** EVT-1: a judge the organizer listed, with the details they entered. */
function JudgeCard({ judge }: { judge: MockEvent["judges"][number] }) {
  const links = socialLinks(judge.socials ?? {});
  return (
    <article className="glass-card relative flex h-full flex-col overflow-hidden rounded-3xl p-5">
      <span
        aria-hidden
        className="bg-gold/20 pointer-events-none absolute -top-12 -right-12 size-36 rounded-full blur-3xl"
      />
      <div className="relative flex items-center gap-4">
        <span className="ring-gold/30 shrink-0 rounded-full ring-4 ring-offset-2 ring-offset-transparent">
          <Avatar name={judge.name} ring="gold" size="xl" src={judge.imageUrl ?? null} />
        </span>
        <div className="min-w-0">
          <p className="text-gold flex items-center gap-1 text-[11px] font-bold tracking-[0.2em] uppercase">
            <Gavel aria-hidden className="size-3.5" />
            Judge
          </p>
          <h3 className="display-name text-2xl leading-tight">
            {judge.handle ? (
              <Link href={`/profile/${judge.handle}`} className="hover:text-accent">
                {judge.name}
              </Link>
            ) : (
              judge.name
            )}
          </h3>
          <p className="bg-primary/20 text-accent mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold">
            {judge.specialty}
          </p>
        </div>
      </div>
      {judge.achievement && (
        <p className="bg-gold/10 relative mt-4 flex gap-2 rounded-2xl px-3 py-2.5 text-[13px] font-semibold">
          <Award aria-hidden className="text-gold mt-0.5 size-4 shrink-0" />
          {judge.achievement}
        </p>
      )}
      {judge.about && (
        <p className="text-muted relative mt-3 text-[13px] whitespace-pre-line">{judge.about}</p>
      )}
      {(links.length > 0 || judge.handle) && (
        <div className="relative mt-auto flex flex-wrap items-center gap-2 pt-4">
          {links.length > 0 && (
            <ul aria-label={`${judge.name} on social media`} className="flex flex-wrap gap-2">
              {links.map((link) => (
                <li key={link.kind}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${judge.name} on ${link.label}`}
                    className="bg-foreground/8 hover:border-accent/60 flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors"
                  >
                    {link.label}
                    <ExternalLink aria-hidden className="text-muted size-3" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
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
    <Section title="How it is judged" eyebrow="Fair play">
      <ul className={cn("grid gap-3", inApp ? "wide:grid-cols-2" : "sm:grid-cols-2")}>
        {items.map(({ category, lines, note, prizes }) => (
          <li key={category.id} className="glass-card rounded-3xl p-4">
            {category.style && (
              <p className="text-accent text-[11px] font-bold tracking-wider uppercase">
                {category.style}
              </p>
            )}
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

/**
 * With the database the winners come in as `champions` (published results and decided brackets).
 * Without it the sample boards stand in, so the screen can still be reviewed.
 */
function Champions({
  event,
  categories,
  champions,
  inApp,
}: {
  event: MockEvent;
  categories: readonly MockCategory[];
  champions?: readonly CategoryChampions[];
  inApp: boolean;
}) {
  const finished: readonly CategoryChampions[] =
    champions ??
    categories
      .filter((c) => c.eventId === event.id && boards[c.id]?.kind === "final")
      .map((c) => ({
        categoryId: c.id,
        name: c.name,
        unit: boards[c.id]!.unit,
        rows: boards[c.id]!.rows,
      }));
  return (
    <Section title="Champions" eyebrow="Results">
      {finished.length ? (
        <ul className={cn("grid gap-4", inApp ? "wide:grid-cols-2" : "sm:grid-cols-2")}>
          {finished.map((category) => (
            <li key={category.categoryId} className="glass-card rounded-3xl p-4 pb-0">
              <h3 className="display-name mb-3 text-lg">{category.name}</h3>
              <Podium rows={category.rows} unit={category.unit} />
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
  champions,
  inApp = false,
}: {
  event: MockEvent;
  categories: readonly MockCategory[];
  /** Winners of a finished event, read from the database. Left out, the sample boards are used. */
  champions?: readonly CategoryChampions[];
  inApp?: boolean;
}) {
  const Wrap = inApp ? PhoneWrap : Container;
  const list = categories.filter((c) => c.eventId === event.id);
  const past = event.status === "past";
  const from = lowestPrice(categories, event.id);
  // Tickets follow their own window, not the event's start: they can sell while the event runs.
  const sales = salesStateNow(event);
  const canRegister = sales === "open" && list.some((c) => c.seatsLeft > 0);
  const note = past ? "" : salesNoteNow(event);
  const seatsOpen = list.reduce((sum, c) => sum + c.seatsLeft, 0);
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
            ? "wide:lg:-mx-10 -mx-4.5 -mt-3 min-h-72 rounded-b-[2.25rem]"
            : "min-h-80 rounded-b-[2.25rem] lg:min-h-96"
        }
      >
        {/* Soft coloured light behind the glass, so the banner is never a flat block. */}
        <span
          aria-hidden
          className="bg-primary/50 pointer-events-none absolute -top-16 -right-10 size-64 rounded-full blur-3xl"
        />
        <span
          aria-hidden
          className="bg-secondary/25 pointer-events-none absolute bottom-10 -left-16 size-56 rounded-full blur-3xl"
        />
        <Wrap className={inApp ? "wide:lg:px-10 px-4.5 pb-14" : "pb-14"}>
          <div className="mb-8 flex items-center gap-2">
            <Link
              href={inApp ? "/dancer/events" : "/events"}
              className="glass flex min-h-11 items-center gap-1 rounded-full py-1 pr-4 pl-2 text-[13px] font-semibold"
            >
              <ChevronLeft aria-hidden className="size-4" /> All events
            </Link>
            <span className="flex-1" />
            <ShareButton title={event.name} path={`/event/${event.slug}`} />
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {event.status === "live" && <LiveBadge />}
            {past && <Pill>Finished</Pill>}
            {event.styles.map((style) => (
              <Pill key={style}>{style}</Pill>
            ))}
            {canRegister && <Pill tone="success">{seatsOpen} seats open</Pill>}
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

      <PickerProvider categories={list}>
        <Wrap>
          <ul className="glass relative z-10 -mt-9 flex flex-col gap-2 rounded-3xl p-3.5 text-sm sm:grid sm:grid-cols-3 sm:gap-3">
            <li className="flex items-center gap-3">
              <CalendarDays aria-hidden className={icon} />
              <span>
                <span className="block font-semibold">{formatDate(event.startsAt)}</span>
                <span className="text-muted block text-xs">
                  {formatTime(event.startsAt)} to {formatTime(event.endsAt)}
                </span>
              </span>
            </li>
            <li className="flex items-center gap-3">
              <MapPin aria-hidden className={icon} />
              <a
                href={map}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 flex-col justify-center underline-offset-2 hover:underline"
              >
                <span className="font-semibold">{event.venue}</span>
                <span className="text-muted text-xs">{event.city} (map)</span>
              </a>
            </li>
            <li className="flex items-center gap-3">
              <Users aria-hidden className={icon} />
              <span>
                <span className="text-muted block text-xs">Hosted by</span>
                <span className="flex items-center gap-1.5 font-semibold">
                  {event.organizer.name}
                  {event.organizer.verified && (
                    <>
                      <ShieldCheck aria-hidden className="text-gold size-4 shrink-0" />
                      <span className="sr-only">Verified organizer</span>
                    </>
                  )}
                </span>
              </span>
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
              {past && (
                <Champions
                  event={event}
                  categories={categories}
                  champions={champions}
                  inApp={inApp}
                />
              )}

              <Section title="Choose your pass" eyebrow="Categories and tickets">
                {note && (
                  <p
                    role="status"
                    className={cn(
                      "glass-card mb-3 rounded-2xl px-4 py-3 text-sm font-semibold",
                      sales === "open" ? "text-success" : "text-warning",
                    )}
                  >
                    {note}
                  </p>
                )}
                {list.length ? (
                  <div className="flex flex-col gap-5">
                    {groupByStyle(list).map((group, _, groups) => (
                      <div key={group.style || "other"}>
                        {(group.style || groups.length > 1) && (
                          <h3 className="display-title mb-2 text-2xl">
                            {group.style || "Other tickets"}
                          </h3>
                        )}
                        <ul
                          className={cn(
                            "grid gap-3",
                            inApp ? "wide:grid-cols-2" : "sm:grid-cols-2",
                          )}
                        >
                          {group.categories.map((category) => (
                            <CategoryCard
                              key={category.id}
                              category={category}
                              past={past}
                              selectable={canRegister && category.seatsLeft > 0}
                            />
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted">Categories will be announced soon.</p>
                )}
              </Section>

              <HowJudged categories={list} inApp={inApp} />

              {event.judges.length > 0 && (
                <Section title="Meet the judges" eyebrow="The panel">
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
                        <JudgeCard judge={judge} />
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {event.schedule.length > 0 && (
                <Section title="Run of show" eyebrow="Schedule">
                  <ol className="glass-card relative flex flex-col gap-0.5 rounded-3xl p-4">
                    {event.schedule.map((item) => (
                      <li key={item.time} className="relative flex gap-4 py-2.5">
                        <span className="text-accent w-14 shrink-0 font-mono text-xs leading-6">
                          {item.time}
                        </span>
                        <span
                          aria-hidden
                          className="bg-primary ring-primary/25 mt-2 size-2 shrink-0 rounded-full ring-4"
                        />
                        <span className="leading-6">{item.label}</span>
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
          <StickyBar
            slug={event.slug}
            className={cn(
              "bg-background/95 sticky bottom-0 z-20 mt-6 flex items-center gap-4 rounded-t-3xl border-t px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur",
              inApp ? "wide:lg:-mx-10 wide:lg:px-10 -mx-4.5 -mb-3" : "lg:hidden",
            )}
          />
        )}
      </PickerProvider>
    </>
  );
}

function PhoneWrap(props: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} />;
}
