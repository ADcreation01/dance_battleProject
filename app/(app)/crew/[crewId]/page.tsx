import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequireAccess } from "@/components/auth/require-access";
import { CrewManager } from "@/components/dancer/crew-manager";
import { LiveCrewManager } from "@/components/dancer/live-crew-manager";
import { PageHeader } from "@/components/layout/page-header";
import { findCrew } from "@/lib/mock/people";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Manage crew" };

export default async function Page({ params }: PageProps<"/crew/[crewId]">) {
  const { crewId } = await params;
  if (hasSupabase) {
    // The captain's crew comes from the database; the access check uses the login's own crews.
    return (
      <RequireAccess access={{ crewId }}>
        <div className="flex flex-col gap-4">
          <PageHeader title="Manage crew" backHref="/dancer/me" />
          <LiveCrewManager crewId={crewId} />
        </div>
      </RequireAccess>
    );
  }
  const crew = findCrew(crewId);
  if (!crew) notFound();
  return (
    <RequireAccess access={{ crewId: crew.id }}>
      <div className="flex flex-col gap-4">
        <PageHeader title={crew.name} backHref="/dancer/me" />
        <CrewManager crew={crew} />
      </div>
    </RequireAccess>
  );
}
