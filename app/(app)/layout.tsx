import { RequireAccess } from "@/components/auth/require-access";
import { AppHeader } from "@/components/layout/app-header";
import { DancerNav } from "@/components/layout/dancer-nav";

/** Logged-in phone shell: role pill on top, tabs at the bottom. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="stage-glow mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <AppHeader />
      <main className="flex-1 px-4.5 py-3">
        <RequireAccess access="account">{children}</RequireAccess>
      </main>
      <DancerNav signedInOnly />
    </div>
  );
}
