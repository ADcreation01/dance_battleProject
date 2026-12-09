import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { StaffManager } from "@/components/organizer/staff-manager";

export const metadata: Metadata = { title: "Judges and staff" };

export default async function Page({ params }: PageProps<"/organizer/events/[eventId]/staff">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "manage", eventId }}>
      <StaffManager eventId={eventId} />
    </RequireAccess>
  );
}
