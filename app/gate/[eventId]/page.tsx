import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { GateScanner } from "@/components/gate/gate-scanner";

export const metadata: Metadata = { title: "Gate scanner" };

export default async function Page({ params }: PageProps<"/gate/[eventId]">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "gate", eventId }}>
      <GateScanner eventId={eventId} />
    </RequireAccess>
  );
}
