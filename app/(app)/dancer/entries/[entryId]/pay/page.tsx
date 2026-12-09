import type { Metadata } from "next";
import { PayForm } from "@/components/dancer/pay-form";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Pay" };

export default async function Page({ params }: PageProps<"/dancer/entries/[entryId]/pay">) {
  const { entryId } = await params;
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Pay by UPI" backHref={`/dancer/entries/${entryId}`} />
      <PayForm id={entryId} />
    </div>
  );
}
