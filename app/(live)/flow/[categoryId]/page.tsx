import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryChips } from "@/components/layout/category-chips";
import { LiveTabs } from "@/components/layout/live-tabs";
import { FlowView } from "@/components/live/flow-view";
import { Bracket } from "@/components/stage/bracket";
import { JourneyPath } from "@/components/stage/journey-path";
import { Section } from "@/components/ui/section";
import { formatDate } from "@/lib/format";
import { whenLabel } from "@/lib/events/sales";
import { getCatalogue, getFlow } from "@/lib/data/catalogue-server";
import { hasSupabase } from "@/lib/supabase/env";
import {
  categories,
  findCategory,
  findEvent,
  type MockCategory,
  type MockEvent,
} from "@/lib/mock/data";
import { championOf, flows, type Flow } from "@/lib/mock/show";
import { shareMeta } from "@/lib/site";

// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

export function generateStaticParams() {
  return hasSupabase ? [] : categories.map((category) => ({ categoryId: category.id }));
}

/** The category, its event and its sisters, from the database or the sample data. */
async function load(categoryId: string) {
  if (!hasSupabase) {
    const category = findCategory(categoryId);
    const event = category && findEvent(category.eventId);
    return category && event ? { category, event, siblings: undefined } : null;
  }
  const catalogue = await getCatalogue();
  const category = catalogue.categories.find((c) => c.id === categoryId);
  const event = category && catalogue.events.find((e) => e.id === category.eventId);
  if (!category || !event) return null;
  return {
    category,
    event,
    siblings: catalogue.categories.filter((c) => c.eventId === event.id),
  };
}

export async function generateMetadata({
  params,
}: PageProps<"/flow/[categoryId]">): Promise<Metadata> {
  const found = await load((await params).categoryId);
  if (!found) return {};
  return shareMeta(
    `${found.category.name} flow · ${found.event.name}`,
    "From registration to champion.",
  );
}

/** Categories without a sample flow: registration open, or finished. */
function plainFlow(category: MockCategory, event: MockEvent): Flow {
  const past = event.status === "past";
  const taken = category.capacity - category.seatsLeft;
  return {
    stages: [
      {
        label: "Registration",
        note: past
          ? `${taken} entries`
          : `${taken} of ${category.capacity} places taken · closes ${whenLabel(category.closesAt)}`,
        state: past ? "done" : "now",
      },
      {
        label: category.about,
        note: past ? "Finished" : `Starts ${formatDate(event.startsAt)}`,
        state: past ? "done" : "next",
      },
    ],
    champion: past
      ? { name: championOf(category.id)?.name, note: formatDate(event.startsAt) }
      : { note: "Decided on the day" },
  };
}

export default async function FlowPage({ params }: PageProps<"/flow/[categoryId]">) {
  const found = await load((await params).categoryId);
  if (!found) notFound();
  const { category, event, siblings } = found;
  const live = hasSupabase ? await getFlow(category) : null;
  if (hasSupabase && !live) throw new Error("The flow could not be read.");
  const flow = live ?? flows[category.id] ?? plainFlow(category, event);

  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto w-full max-w-md">
        <LiveTabs eventId={event.id} categoryId={category.id} current="flow" />
      </div>
      <h1 className="display-title text-3xl">{category.name}</h1>
      <p className="text-muted -mt-2 text-xs">{event.name}</p>
      <CategoryChips eventId={event.id} current={category.id} view="flow" list={siblings} />

      {live ? (
        <FlowView categoryId={category.id} initial={live} />
      ) : (
        <>
          <div className="mt-2">
            <JourneyPath flow={flow} />
          </div>

          {flow.rounds && (
            <Section title="Bracket" className="mt-4">
              <Bracket rounds={flow.rounds} />
              <p className="text-muted mt-1 text-xs">Numbers show rounds won.</p>
            </Section>
          )}
        </>
      )}
    </div>
  );
}
