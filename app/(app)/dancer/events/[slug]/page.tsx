import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventDetail } from "@/app/(site)/event/[slug]/event-detail";
import { getCatalogue, getEventChampions } from "@/lib/data/catalogue-server";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Event" };

// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

export default async function Page({ params }: PageProps<"/dancer/events/[slug]">) {
  const { slug } = await params;
  const { events, categories } = await getCatalogue();
  const event = events.find((e) => e.slug === slug);
  if (!event) notFound();
  const champions =
    hasSupabase && event.status === "past"
      ? await getEventChampions(categories.filter((c) => c.eventId === event.id))
      : undefined;
  return <EventDetail event={event} categories={categories} champions={champions} inApp />;
}
