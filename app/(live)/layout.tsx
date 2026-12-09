import { DancerNav } from "@/components/layout/dancer-nav";
import { Brand } from "@/components/layout/brand";
import { SiteLoginLink } from "@/components/layout/site-login-link";

/** Live view, tournament flow and leaderboard: the same for every role, and public. */
export default function LiveLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <header className="flex items-center justify-between px-4.5 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <Brand />
        <SiteLoginLink />
      </header>
      <main className="flex-1 px-4.5 py-3">{children}</main>
      <DancerNav signedInOnly />
    </div>
  );
}
