import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { RunOfShow } from "@/components/control/run-of-show";

export const metadata: Metadata = { title: "Run of show" };

export default async function Page({ params }: PageProps<"/control/[eventId]">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "control", eventId }}>
      <RunOfShow eventId={eventId} />
    </RequireAccess>
  );
}
