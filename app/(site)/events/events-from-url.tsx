"use client";

import { useSearchParams } from "next/navigation";
import type { Catalogue } from "@/lib/data/catalogue";
import { EventsView, tabs } from "./events-view";

/** Opens the tab named in the address, for example /events?tab=past. */
export function EventsFromUrl({ events, categories, inApp }: Catalogue & { inApp?: boolean }) {
  const asked = useSearchParams().get("tab");
  const status = tabs.find((tab) => tab.status === asked)?.status ?? "upcoming";
  return (
    <EventsView
      key={status}
      status={status}
      events={events}
      categories={categories}
      inApp={inApp}
    />
  );
}
