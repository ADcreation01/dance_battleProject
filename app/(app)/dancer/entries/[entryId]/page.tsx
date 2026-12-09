import type { Metadata } from "next";
import { EntryStatus } from "@/components/dancer/entry-status";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Registration status" };

export default async function Page({ params }: PageProps<"/dancer/entries/[entryId]">) {
  const { entryId } = await params;
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Registration" backHref="/dancer/tickets" />
      <EntryStatus id={entryId} />
    </div>
  );
}
