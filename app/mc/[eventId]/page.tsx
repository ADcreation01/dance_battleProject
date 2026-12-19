import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { McPage } from "@/components/mc/mc-page";

export const metadata: Metadata = { title: "MC" };

// LIVE-5: the host and the organizer team, the same people who run the show from the control screen.
export default async function Page({ params }: PageProps<"/mc/[eventId]">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "control", eventId }}>
      <McPage eventId={eventId} />
    </RequireAccess>
  );
}
