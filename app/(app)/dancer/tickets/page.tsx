import type { Metadata } from "next";
import { TicketList } from "@/components/dancer/ticket-list";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Tickets" };

export default function Page() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Tickets" />
      <TicketList />
    </div>
  );
}
