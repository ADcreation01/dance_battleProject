// Sample organizer applications, reports, artists and leads for the admin screens.
// All names are made up. Step 4 reads the real tables, behind RLS for the super admin.
export type OrganizerStatus = "pending" | "approved" | "rejected" | "suspended";

export type OrganizerApplication = {
  id: string;
  name: string;
  city: string;
  social: string;
  phone: string;
  upiId: string;
  appliedAt: string;
  status: OrganizerStatus;
  reason?: string;
};

export const organizerSeed: readonly OrganizerApplication[] = [
  {
    id: "o1",
    name: "Buck Session",
    city: "Pune",
    social: "@bucksession",
    phone: "9820011001",
    upiId: "buck@okaxis",
    appliedAt: "2026-12-07T09:00:00Z",
    status: "pending",
  },
  {
    id: "o2",
    name: "Floor Theory",
    city: "Delhi",
    social: "instagram.com/floortheory",
    phone: "9810022002",
    upiId: "floor@oksbi",
    appliedAt: "2026-12-06T14:30:00Z",
    status: "pending",
  },
  {
    id: "o3",
    name: "Stage Night Collective",
    city: "Bengaluru",
    social: "@stagenight",
    phone: "9845033003",
    upiId: "stagenight@okhdfcbank",
    appliedAt: "2026-11-02T10:00:00Z",
    status: "approved",
  },
  {
    id: "o4",
    name: "Cypher City Crew",
    city: "Mumbai",
    social: "@cyphercity",
    phone: "9833044004",
    upiId: "cypher@okicici",
    appliedAt: "2026-10-12T10:00:00Z",
    status: "approved",
  },
];

export type ModerationItem = {
  id: string;
  kind: "Event" | "Profile" | "Image";
  title: string;
  owner: string;
  hidden: boolean;
  reason?: string;
};

export const moderationSeed: readonly ModerationItem[] = [
  { id: "x1", kind: "Event", title: "Pop Lock Delhi", owner: "Floor Theory", hidden: false },
  {
    id: "x2",
    kind: "Image",
    title: "Poster · Krump Kingdom",
    owner: "Buck Session",
    hidden: false,
  },
  { id: "x3", kind: "Profile", title: "B-girl Nova", owner: "Nova", hidden: false },
];

export type ArtistRequest = {
  id: string;
  name: string;
  city: string;
  styles: string;
  verified: boolean;
};

export const artistSeed: readonly ArtistRequest[] = [
  { id: "a1", name: "Sly", city: "Delhi", styles: "Locking, Funk", verified: false },
  { id: "a2", name: "Mira Kapoor", city: "Bengaluru", styles: "Contemporary", verified: true },
  { id: "a3", name: "Tempo", city: "Chennai", styles: "Hip-hop", verified: false },
];

export type LeadStatus = "new" | "contacted" | "converted" | "closed";
export const leadStatuses: readonly LeadStatus[] = ["new", "contacted", "converted", "closed"];

export type LeadRow = {
  id: string;
  name: string;
  organization: string;
  city: string;
  eventType: string;
  expected: string;
  message: string;
  status: LeadStatus;
  /** When the request came in (ISO time). */
  receivedAt?: string;
};

export const leadSeed: readonly LeadRow[] = [
  {
    id: "l1",
    name: "Rhea Menon",
    organization: "Kochi Groove Collective",
    city: "Kochi",
    eventType: "Battle",
    expected: "Feb 2027",
    message: "Need brackets and a projector screen for 120 dancers.",
    status: "new",
    receivedAt: "2026-12-08T10:15:00Z",
  },
  {
    id: "l2",
    name: "Aman Gill",
    organization: "Gill Studios",
    city: "Chandigarh",
    eventType: "Stage competition",
    expected: "Mar 2027",
    message: "Solo and group stage with 5 judges.",
    status: "contacted",
    receivedAt: "2026-12-05T16:40:00Z",
  },
  {
    id: "l3",
    name: "Sana Iyer",
    organization: "",
    city: "Hyderabad",
    eventType: "Workshop",
    expected: "Not decided",
    message: "",
    status: "new",
    receivedAt: "2026-12-09T08:05:00Z",
  },
];

export const platformCounts = [
  { label: "Users", value: "1,284" },
  { label: "Events", value: "37" },
  { label: "Registrations", value: "2,906" },
  { label: "Check-ins", value: "1,911" },
] as const;
