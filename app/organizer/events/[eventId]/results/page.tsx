import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { ResultsBoard } from "@/components/organizer/results-board";

export const metadata: Metadata = { title: "Results" };

export default async function Page({ params }: PageProps<"/organizer/events/[eventId]/results">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "manage", eventId }}>
      <ResultsBoard eventId={eventId} />
    </RequireAccess>
  );
}
