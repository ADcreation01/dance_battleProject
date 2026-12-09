import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { Overview } from "@/components/organizer/overview";

export const metadata: Metadata = { title: "Overview" };

export default async function Page({ params }: PageProps<"/organizer/events/[eventId]">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "manage", eventId }}>
      <Overview eventId={eventId} />
    </RequireAccess>
  );
}
