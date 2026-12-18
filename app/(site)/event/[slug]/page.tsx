import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/format";
import { getCatalogue, getEventChampions } from "@/lib/data/catalogue-server";
import { events as sampleEvents } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";
import { shareMeta } from "@/lib/site";
import { EventDetail } from "./event-detail";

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

export default async function EventPage({ params }: PageProps<"/event/[slug]">) {
  const { slug } = await params;
  const { events, categories } = await getCatalogue();
  const event = events.find((e) => e.slug === slug);
  if (!event) notFound();
  // With the database a finished event shows its real winners. The sample data keeps its own boards.
  const champions =
    hasSupabase && event.status === "past"
      ? await getEventChampions(categories.filter((c) => c.eventId === event.id))
      : undefined;
  return <EventDetail event={event} categories={categories} champions={champions} />;
}
