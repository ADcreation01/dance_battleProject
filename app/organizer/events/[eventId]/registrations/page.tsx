import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { RegistrationsTable } from "@/components/organizer/registrations-table";

export const metadata: Metadata = { title: "Registrations" };

export default async function Page({
  params,
}: PageProps<"/organizer/events/[eventId]/registrations">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "manage", eventId }}>
      <RegistrationsTable eventId={eventId} />
    </RequireAccess>
  );
}
