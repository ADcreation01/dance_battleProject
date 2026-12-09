import type { Metadata } from "next";
import { EventWizard } from "@/components/organizer/wizard/event-wizard";

export const metadata: Metadata = { title: "Create event" };

export default async function Page({ searchParams }: PageProps<"/organizer/events/new">) {
  const { draft } = await searchParams;
  return <EventWizard draftId={typeof draft === "string" ? draft : undefined} />;
}
