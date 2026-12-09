import type { Metadata } from "next";
import { CreateCrewForm } from "@/components/dancer/create-crew-form";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Create a crew" };

export default function Page() {
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="New crew" backHref="/dancer/me" />
      <CreateCrewForm />
    </div>
  );
}
