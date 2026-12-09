// Sample notifications for the UI build (NOT-1). Step 4 reads them from the database.
export type NotificationKind =
  "payment_approved" | "payment_rejected" | "ticket_ready" | "crew_invite" | "up_next" | "results";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  at: string;
  href: string;
  unread: boolean;
};

export const notifications: readonly AppNotification[] = [
  {
    id: "n5",
    kind: "payment_rejected",
    title: "Payment rejected",
    body: "Winter Clash · Solo Stage. Amount mismatch. Upload a new screenshot.",
    at: "2026-12-06T10:15:00Z",
    href: "/dancer/entries/bk-0061",
    unread: true,
  },
  {
    id: "n4",
    kind: "crew_invite",
    title: "Tara confirmed",
    body: "Tara is on your roster for Crew Battle 5v5.",
    at: "2026-12-05T16:40:00Z",
    href: "/crew/rhythm-republic",
    unread: true,
  },
  {
    id: "n3",
    kind: "ticket_ready",
    title: "Your ticket is ready",
    body: "Winter Clash 2026 · 1v1 Breaking. Show the QR code at the gate.",
    at: "2026-11-26T09:05:00Z",
    href: "/dancer/tickets/bk-0042",
    unread: false,
  },
  {
    id: "n2",
    kind: "payment_approved",
    title: "Payment approved",
    body: "Stage Night Collective matched your UTR.",
    at: "2026-11-26T09:04:00Z",
    href: "/dancer/entries/bk-0042",
    unread: false,
  },
  {
    id: "n1",
    kind: "results",
    title: "Results published",
    body: "Cypher City Vol.2 · you finished 1st in 1v1 Breaking.",
    at: "2026-11-14T15:30:00Z",
    href: "/event/cypher-city-2",
    unread: false,
  },
];
