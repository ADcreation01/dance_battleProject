import type { Metadata } from "next";
import { BecomeOrganizerForm } from "@/components/dancer/become-organizer-form";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Become an organizer" };

export default function Page() {
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Run events" backHref="/dancer/me" />
      <BecomeOrganizerForm />
    </div>
  );
}
