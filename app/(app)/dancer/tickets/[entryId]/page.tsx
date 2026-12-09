import type { Metadata } from "next";
import { TicketView } from "@/components/dancer/ticket-view";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Ticket" };

export default async function Page({ params }: PageProps<"/dancer/tickets/[entryId]">) {
  const { entryId } = await params;
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Your ticket" backHref="/dancer/tickets" />
      <TicketView id={entryId} />
    </div>
  );
}
