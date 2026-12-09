import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequireAccess } from "@/components/auth/require-access";
import { JudgeApp } from "@/components/judge/judge-app";
import { findEvent } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Judging" };

export default async function JudgePage({ params }: PageProps<"/judge/[eventId]">) {
  const { eventId } = await params;
  // With a database the event is checked in the browser, where the judge's login is.
  if (!hasSupabase && !findEvent(eventId)) notFound();

  return (
    <div className="flex flex-1 flex-col px-3.5 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-4">
      <RequireAccess access={{ tool: "judge", eventId }}>
        <JudgeApp eventId={eventId} />
      </RequireAccess>
    </div>
  );
}
