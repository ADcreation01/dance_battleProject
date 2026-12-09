import type { Metadata } from "next";
import { EventList } from "@/components/organizer/event-list";

export const metadata: Metadata = { title: "My events" };

export default function Page() {
  return <EventList />;
}
