import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScreenRoot } from "@/components/screen/screen-root";
import { getCatalogue } from "@/lib/data/catalogue-server";
import { events, findEvent } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Battle screen" };
// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

export function generateStaticParams() {
  return hasSupabase ? [] : events.map((event) => ({ eventId: event.id }));
}

/** Where a phone follows the live battle: the app's own address without the scheme. */
const followUrl = (eventId: string) => {
  try {
    return `${new URL(process.env.APP_URL ?? "").host}/live/${eventId}`;
  } catch {
    return `battlekrew.app/live/${eventId}`;
  }
};

/** LIVE-2: opens on any laptop with no login and shows public data only. */
export default async function ScreenPage({ params }: PageProps<"/screen/[eventId]">) {
  const { eventId } = await params;
  const event = hasSupabase
    ? (await getCatalogue()).events.find((e) => e.id === eventId)
    : findEvent(eventId);
  if (!event) notFound();
  return (
    <ScreenRoot
      eventId={event.id}
      eventName={event.name}
      venue={`${event.venue}, ${event.city}`}
      follow={followUrl(event.id)}
    />
  );
}
