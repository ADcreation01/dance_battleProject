import type { Metadata } from "next";
import { Greeting } from "@/components/dancer/greeting";
import { HomeShortcuts } from "@/components/dancer/home-shortcuts";
import { MyRegistrations } from "@/components/dancer/my-registrations";
import { EventCard } from "@/components/stage/event-card";
import { LiveCard } from "@/components/stage/live-card";
import { LinkRow } from "@/components/ui/link-row";
import { Section } from "@/components/ui/section";
import { eventsByStatus, lowestPrice } from "@/lib/data/catalogue";
import { getCatalogue } from "@/lib/data/catalogue-server";
import { boards } from "@/lib/mock/show";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Home" };

// Read the database on every visit. A prebuilt copy cannot refresh on the Worker (its page cache
// is read-only), so it would stay as it was at build time and never show a new event. The Worker
// keeps each page for 5 seconds (custom-worker.js), so a crowd costs one read.
export const dynamic = "force-dynamic";

export default async function Page() {
  const { events, categories } = await getCatalogue();
  const live = eventsByStatus(events, "live");
  const upcoming = eventsByStatus(events, "upcoming").slice(0, 3);
  // The monthly ranking has no real data yet, so only the preview shows the sample one.
  const leader = hasSupabase ? undefined : boards["wc-solo-stage"]?.rows[0];

  return (
    <div className="flex flex-col gap-1">
      <Greeting />

      {live.length > 0 && (
        <Section title="Live now" className="mt-4">
          <ul className="flex flex-col gap-3 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3">
            {live.map((event) => (
              <li key={event.id}>
                <LiveCard event={event} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="mt-5">
        <MyRegistrations />
      </div>

      <Section title="Upcoming events" action={{ href: "/dancer/events", label: "See all" }}>
        {upcoming.length === 0 && (
          <p className="text-muted text-[13px]">No upcoming events yet. Check back soon.</p>
        )}
        <ul className="flex flex-col gap-3 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3">
          {upcoming.map((event) => (
            <li key={event.id}>
              <EventCard
                event={event}
                from={lowestPrice(categories, event.id)}
                base="/dancer/events"
              />
            </li>
          ))}
        </ul>
      </Section>

      {leader && (
        <Section
          title="Top this month"
          action={{ href: "/leaderboard/wc-solo-stage", label: "Leaderboard" }}
        >
          <LinkRow
            href="/leaderboard/wc-solo-stage"
            leading={<span className="display-title text-gold text-2xl">#1</span>}
            title={leader.name}
            note={`Solo Stage · ${leader.score} points`}
          />
        </Section>
      )}

      <Section title="More">
        <HomeShortcuts />
      </Section>
    </div>
  );
}
