import { AdminOnly } from "@/components/auth/admin-only";
import { RequireAccess } from "@/components/auth/require-access";
import { AppHeader } from "@/components/layout/app-header";
import { DancerNav } from "@/components/layout/dancer-nav";

/** Logged-in shell: role pill on top, tabs at the bottom. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // The glow sits on the full width, so a tablet or laptop shows no box around the column.
    <div className="stage-glow">
      <div className="app-column mx-auto flex min-h-dvh w-full max-w-md flex-col wide:max-w-none">
        <AppHeader />
        <main className="flex-1 px-4.5 py-3 wide:lg:px-10">
          <RequireAccess access="account">
            <AdminOnly>{children}</AdminOnly>
          </RequireAccess>
        </main>
        <DancerNav signedInOnly />
      </div>
    </div>
  );
}
