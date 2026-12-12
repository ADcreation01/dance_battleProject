// ADM-1 to ADM-5: rows of the admin tables turned into what the console shows. Pure functions, tested
// without a database.
import type {
  ArtistRequest,
  LeadRow,
  LeadStatus,
  ModerationItem,
  OrganizerApplication,
  OrganizerStatus,
} from "@/lib/mock/admin-data";

const organizerStatuses: readonly string[] = ["pending", "approved", "rejected", "suspended"];
const leadStatuses: readonly string[] = ["new", "contacted", "converted", "closed"];

type OrganizerRow = {
  id: string;
  name: string;
  city: string;
  social: string;
  phone: string;
  upi_id: string | null;
  created_at: string;
  status: string;
  decision_reason: string | null;
};

/** Applications waiting come first, then the rest, newest first in each group. */
export function toOrganizers(rows: readonly OrganizerRow[]): OrganizerApplication[] {
  return rows
    .map((o) => ({
      id: o.id,
      name: o.name,
      city: o.city,
      social: o.social,
      phone: o.phone,
      upiId: o.upi_id ?? "",
      appliedAt: o.created_at,
      status: (organizerStatuses.includes(o.status) ? o.status : "pending") as OrganizerStatus,
      reason: o.decision_reason ?? undefined,
    }))
    .sort(
      (a, b) =>
        Number(b.status === "pending") - Number(a.status === "pending") ||
        b.appliedAt.localeCompare(a.appliedAt),
    );
}

export type EventModerationRow = {
  id: string;
  title: string;
  hidden: boolean;
  hidden_reason: string | null;
  organizer_id: string;
};
export type ProfileModerationRow = {
  id: string;
  name: string;
  handle: string | null;
  hidden: boolean;
  hidden_reason: string | null;
};

/** Events and profiles an admin can hide. Hidden ones come first so they are easy to restore. */
export function toModeration(
  events: readonly EventModerationRow[],
  profiles: readonly ProfileModerationRow[],
  organizerNames: Readonly<Record<string, string>>,
): ModerationItem[] {
  const items: ModerationItem[] = [
    ...events.map((e) => ({
      id: e.id,
      kind: "Event" as const,
      title: e.title,
      owner: organizerNames[e.organizer_id] ?? "Organizer",
      hidden: e.hidden,
      reason: e.hidden_reason ?? undefined,
    })),
    ...profiles.map((p) => ({
      id: p.id,
      kind: "Profile" as const,
      title: p.name,
      owner: p.handle ? `@${p.handle}` : "No handle yet",
      hidden: p.hidden,
      reason: p.hidden_reason ?? undefined,
    })),
  ];
  return items.sort((a, b) => Number(b.hidden) - Number(a.hidden));
}

export function toArtists(
  roles: readonly { user_id: string; verified: boolean }[],
  profiles: readonly { id: string; name: string; city: string | null; styles: string[] }[],
): ArtistRequest[] {
  const byId = new Map(profiles.map((p) => [p.id, p]));
  return roles
    .flatMap((r) => {
      const p = byId.get(r.user_id);
      return p
        ? [
            {
              id: r.user_id,
              name: p.name,
              city: p.city ?? "",
              styles: p.styles.join(", "),
              verified: r.verified,
            },
          ]
        : [];
    })
    .sort((a, b) => Number(a.verified) - Number(b.verified) || a.name.localeCompare(b.name));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-02-14" as "Feb 2027"; a lead with no date yet reads "No date yet". */
export function expectedMonth(date: string | null): string {
  const m = date?.match(/^(\d{4})-(\d{2})/);
  return m ? `${MONTHS[Number(m[2]) - 1] ?? ""} ${m[1]}` : "No date yet";
}

type LeadDbRow = {
  id: string;
  name: string;
  phone: string;
  organization: string;
  city: string;
  event_type: string;
  expected_date: string | null;
  message: string;
  status: string;
  created_at: string;
};

export type Lead = LeadRow & { phone: string };

/** New requests come first, then the rest by newest. */
export function toLeads(rows: readonly LeadDbRow[]): Lead[] {
  return [...rows]
    .sort(
      (a, b) =>
        Number(b.status === "new") - Number(a.status === "new") ||
        b.created_at.localeCompare(a.created_at),
    )
    .map((l) => ({
      id: l.id,
      name: l.name,
      phone: l.phone,
      organization: l.organization,
      city: l.city,
      eventType: l.event_type,
      expected: expectedMonth(l.expected_date),
      message: l.message,
      receivedAt: l.created_at,
      status: (leadStatuses.includes(l.status) ? l.status : "new") as LeadStatus,
    }));
}

export type Counts = { label: string; value: string }[];

/** The four platform counts, with thousands separators the Indian way, as shown elsewhere. */
export function toCounts(c: {
  users: number;
  events: number;
  registrations: number;
  check_ins: number;
}): Counts {
  const n = (v: number) => v.toLocaleString("en-IN");
  return [
    { label: "Users", value: n(c.users) },
    { label: "Events", value: n(c.events) },
    { label: "Registrations", value: n(c.registrations) },
    { label: "Check-ins", value: n(c.check_ins) },
  ];
}
