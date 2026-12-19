import { TeamShell } from "@/components/layout/team-shell";

export default async function Layout({ children, params }: LayoutProps<"/mc/[eventId]">) {
  const { eventId } = await params;
  return <TeamShell eventId={eventId}>{children}</TeamShell>;
}
