import type { Metadata } from "next";
import { RequireAccess } from "@/components/auth/require-access";
import { JoinForm } from "@/components/judge/join-form";
import { MyJudgeEvents } from "@/components/judge/my-events";
import { AppHeader } from "@/components/layout/app-header";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Join as judge" };

export default function JudgeHomePage() {
  return (
    <>
      <AppHeader />
      <main className="flex flex-1 flex-col gap-4 px-4.5 py-3 wide:lg:px-10">
        {/* Any account may open this: entering the event code is how you become a judge. */}
        <RequireAccess access="account">
          <PageHeader title="Join as judge" backHref="/dancer" />
          <MyJudgeEvents />
          <p className="text-muted text-[13px]">
            Enter the 6-digit code from the organizer, or open your invite link. You land on the
            current screen of the event.
          </p>
          <JoinForm />
        </RequireAccess>
      </main>
    </>
  );
}
