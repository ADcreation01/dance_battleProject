import { RequireAccess } from "@/components/auth/require-access";
import { AppHeader } from "@/components/layout/app-header";

/** Organizer screens that are not tied to one event. */
export default function OrganizerHomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-column mx-auto flex min-h-dvh w-full max-w-3xl flex-col phone-view:max-w-md wide:max-w-none">
      <AppHeader />
      <main className="flex-1 px-4.5 py-3 wide:lg:px-10">
        <RequireAccess access="organizer">{children}</RequireAccess>
      </main>
    </div>
  );
}
