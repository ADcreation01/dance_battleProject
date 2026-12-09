import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveTabs } from "@/components/layout/live-tabs";
import { LiveBattleView } from "@/components/live/live-battle-view";
import { CountdownRing } from "@/components/stage/countdown-ring";
import { Avatar } from "@/components/ui/avatar";
import { LiveBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/ui/states";
import { formatDate, formatTime } from "@/lib/format";
import { getCatalogue, getLiveScreen } from "@/lib/data/catalogue-server";
import { events, findCategory, findEvent, type MockEvent } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";
import { liveBattles, type LiveBattle } from "@/lib/mock/show";
import { shareMeta } from "@/lib/site";
import { cn } from "@/lib/utils";
import { RoleActions } from "./role-actions";

// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

export function generateStaticParams() {
  return hasSupabase ? [] : events.map((event) => ({ eventId: event.id }));
}

const findAny = async (eventId: string) =>
  hasSupabase ? (await getCatalogue()).events.find((e) => e.id === eventId) : findEvent(eventId);

export async function generateMetadata({
  params,
}: PageProps<"/live/[eventId]">): Promise<Metadata> {
  const event = await findAny((await params).eventId);
  if (!event) return {};
  return shareMeta(`${event.name} live`, "Current battle, judge votes and who is up next.");
}

function Dancer({ name, side }: { name: string; side: "a" | "b" }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
      <Avatar name={name} ring={side} size="lg" />
      <span className={cn("display-title text-lg", side === "a" ? "text-side-a" : "text-side-b")}>
        {name}
      </span>
    </div>
  );
}

function Battle({ battle }: { battle: LiveBattle }) {
  const names = { a: battle.a, b: battle.b, tie: "Tie" };
  return (
    <>
      <div className="rounded-card bg-surface stage-glow border p-4">
        <p className="display-name text-muted text-center text-xs tracking-widest">
          {battle.stage} · Round {battle.round} of {battle.rounds}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Dancer name={battle.a} side="a" />
          <CountdownRing seconds={battle.secondsLeft} total={battle.turnSeconds} />
          <Dancer name={battle.b} side="b" />
        </div>
        <div aria-hidden className="mt-3 flex justify-center gap-1.5">
          {Array.from({ length: battle.rounds }, (_, index) => (
            <span
              key={index}
              className={cn(
                "h-1.5 w-6 rounded-full",
                index < battle.round ? "bg-accent" : "bg-surface-raised",
              )}
            />
          ))}
        </div>
      </div>

      <Section title={`Round ${battle.reveal.round} votes`} className="mt-5">
        <ul className="grid grid-cols-3 gap-2">
          {battle.reveal.votes.map((vote) => (
            <li
              key={vote.judge}
              className={cn(
                "rounded-card bg-surface border p-2.5 text-center",
                vote.choice === "a" && "border-side-a",
                vote.choice === "b" && "border-side-b",
              )}
            >
              <span className="text-muted block text-xs">{vote.judge}</span>
              <span
                className={cn(
                  "display-name block text-base",
                  vote.choice === "a" && "text-side-a",
                  vote.choice === "b" && "text-side-b",
                )}
              >
                {names[vote.choice]}
              </span>
            </li>
          ))}
        </ul>
        <p className="rounded-card bg-surface mt-2 border px-3.5 py-3">{battle.reveal.summary}</p>
      </Section>
    </>
  );
}

function NotRunning({ event }: { event: MockEvent }) {
  const past = event.status === "past";
  return (
    <EmptyState
      title={past ? "This event has finished" : "Not started yet"}
      action={
        <Link href={`/event/${event.slug}`} className={buttonClass()}>
          {past ? "See the results" : "Event details"}
        </Link>
      }
    >
      {past
        ? "Champions and ranks are on the event page."
        : `Starts ${formatDate(event.startsAt)} at ${formatTime(event.startsAt)}. Battles appear here.`}
    </EmptyState>
  );
}

async function LiveFromDatabase({ eventId }: { eventId: string }) {
  const catalogue = await getCatalogue();
  const event = catalogue.events.find((e) => e.id === eventId);
  if (!event) notFound();
  const initial = await getLiveScreen(event.id);
  if (!initial) throw new Error("The live view could not be read.");
  const first = catalogue.categories.find((c) => c.eventId === event.id)?.id;
  const categoryId = initial.view.categoryId ?? first;
  const past = event.status === "past";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <LiveTabs eventId={event.id} categoryId={categoryId} current="live" />
      <LiveBattleView
        eventId={event.id}
        eventName={event.name}
        eventSlug={event.slug}
        running={event.status === "live"}
        idleTitle={past ? "This event has finished" : "Not started yet"}
        idleAction={past ? "See the results" : "Event details"}
        idleNote={
          past
            ? "Champions and ranks are on the event page."
            : `Starts ${formatDate(event.startsAt)} at ${formatTime(event.startsAt)}. Battles appear here.`
        }
        initial={initial}
        flowHref={categoryId ? `/flow/${categoryId}` : `/event/${event.slug}`}
      />
      <RoleActions eventId={event.id} />
    </div>
  );
}

export default async function LivePage({ params }: PageProps<"/live/[eventId]">) {
  const { eventId } = await params;
  if (hasSupabase) return <LiveFromDatabase eventId={eventId} />;
  const event = findEvent(eventId);
  if (!event) notFound();
  const battle = liveBattles[event.id];

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p className="flex items-center gap-2 text-[13px] font-semibold">
        {battle && <LiveBadge />}
        <Link href={`/event/${event.slug}`} className="flex min-h-11 items-center">
          {event.name}
          {battle && ` · ${findCategory(battle.categoryId)?.name}`}
        </Link>
      </p>
      <LiveTabs eventId={event.id} categoryId={battle?.categoryId} current="live" />

      {battle ? (
        <>
          {/* The empty state has its own heading. */}
          <h1 className="sr-only">{event.name} live battle</h1>
          <Battle battle={battle} />
          <RoleActions eventId={event.id} yourTurn={battle.yourTurn} />
          <Section title="Up next" className="mt-3">
            <ul className="flex flex-col gap-2">
              {battle.upNext.map((next) => (
                <li key={next.title}>
                  <LinkRow
                    href={`/flow/${battle.categoryId}`}
                    title={next.title}
                    note={next.label}
                  />
                </li>
              ))}
            </ul>
          </Section>
        </>
      ) : (
        <NotRunning event={event} />
      )}
    </div>
  );
}
