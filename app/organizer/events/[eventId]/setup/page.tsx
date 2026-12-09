import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { EventSetup } from "@/components/organizer/event-setup";

export const metadata: Metadata = { title: "Event setup" };

export default async function Page({ params }: PageProps<"/organizer/events/[eventId]/setup">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "manage", eventId }}>
      <EventSetup eventId={eventId} />
    </RequireAccess>
  );
}
