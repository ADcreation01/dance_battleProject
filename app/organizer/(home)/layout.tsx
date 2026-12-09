import { RequireAccess } from "@/components/auth/require-access";
import { AppHeader } from "@/components/layout/app-header";

/** Organizer screens that are not tied to one event. */
export default function OrganizerHomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col">
      <AppHeader />
      <main className="flex-1 px-4.5 py-3">
        <RequireAccess access="organizer">{children}</RequireAccess>
      </main>
    </div>
  );
}
