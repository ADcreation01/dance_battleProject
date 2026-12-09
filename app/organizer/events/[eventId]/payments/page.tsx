import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { PaymentsQueue } from "@/components/organizer/payments-queue";

export const metadata: Metadata = { title: "Payments" };

export default async function Page({ params }: PageProps<"/organizer/events/[eventId]/payments">) {
  const { eventId } = await params;
  return (
    <RequireAccess access={{ tool: "payments", eventId }}>
      <PaymentsQueue eventId={eventId} />
    </RequireAccess>
  );
}
