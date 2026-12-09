// Review hub for the UI build: every screen and the shared components. Remove before go-live.
import type { Metadata } from "next";
import Link from "next/link";
import { ComponentGallery } from "@/components/preview-gallery";
import { Brand } from "@/components/layout/brand";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

const areas = [
  {
    title: "Public",
    routes: [
      "/",
      "/events",
      "/events?tab=past",
      "/event/winter-clash-2026",
      "/event/cypher-city-2",
      "/for-organizers",
      "/profile/kaizen",
      "/profile/raze",
      "/crews/rhythm-republic",
      "/live/winter-clash",
      "/live/kochi-groove",
      "/live/cypher-city-3",
      "/flow/wc-1v1-breaking",
      "/leaderboard/wc-solo-stage",
      "/leaderboard/ss-solo",
      "/about",
      "/terms",
      "/privacy",
    ],
  },
  {
    title: "Dancer",
    routes: [
      "/login",
      "/dancer",
      "/dancer/register/winter-clash-2026",
      "/dancer/entries/bk-0061/pay",
      "/dancer/entries/bk-0042",
      "/dancer/tickets",
      "/dancer/tickets/bk-0042",
      "/dancer/me",
      "/dancer/become-organizer",
      "/crew/rhythm-republic",
      "/crew/new",
      "/artist",
      "/notifications",
    ],
  },
  { title: "Judge", routes: ["/judge", "/judge/winter-clash"] },
  {
    title: "Organizer",
    routes: [
      "/organizer",
      "/organizer/events/new",
      "/organizer/events/winter-clash",
      "/organizer/events/winter-clash/setup",
      "/organizer/events/winter-clash/registrations",
      "/organizer/events/winter-clash/payments",
      "/organizer/events/winter-clash/results",
      "/organizer/events/winter-clash/staff",
      "/admin",
    ],
  },
  { title: "Staff", routes: ["/staff", "/gate/winter-clash", "/control/winter-clash"] },
  { title: "Projector", routes: ["/screen/winter-clash"] },
];

export default function PreviewPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4.5 py-4">
      <Brand />
      <PageHeader title="Preview" />
      <p className="text-muted">
        <Link href="/login" className="text-accent font-semibold">
          Pick a sample account
        </Link>{" "}
        first, then open any screen to see who can use it.
      </p>
      {areas.map((area) => (
        <section key={area.title}>
          <h2 className="display-name mb-1.5 text-lg">{area.title}</h2>
          <ul className="rounded-card bg-surface divide-y border">
            {area.routes.map((route) => (
              <li key={route}>
                <Link href={route} className="flex min-h-11 items-center px-3.5 font-mono text-xs">
                  {route}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <ComponentGallery />
    </main>
  );
}
