// Sample judges, staff and correction requests for one event. Step 4 uses the event_staff table
// and the audit log.
export type StaffRole = "judge" | "head_judge" | "approver" | "gate" | "host";

export type Member = {
  id: string;
  name: string;
  /** Shown to the organizer only. Never returned by a public query. */
  email: string;
  role: StaffRole;
  status: "invited" | "active";
};

export const roleLabels: Record<StaffRole, string> = {
  judge: "Judge",
  head_judge: "Head judge",
  approver: "Payment approver",
  gate: "Gate staff",
  host: "Host / MC",
};

export const staffSeed: readonly Member[] = [
  {
    id: "m1",
    name: "B-boy Kaizen",
    email: "kaizen@example.com",
    role: "head_judge",
    status: "active",
  },
  { id: "m2", name: "Lumen", email: "lumen@example.com", role: "judge", status: "active" },
  { id: "m3", name: "Mira Kapoor", email: "mira@example.com", role: "judge", status: "active" },
  { id: "m4", name: "Arjun", email: "arjun@example.com", role: "approver", status: "active" },
  { id: "m5", name: "Priya", email: "priya@example.com", role: "gate", status: "active" },
  { id: "m6", name: "Dev", email: "dev@example.com", role: "host", status: "invited" },
];

export type Correction = {
  id: string;
  judge: string;
  entry: string;
  was: string;
  now: string;
  at: string;
};

/** JDG-6: a judge asks to change something already submitted; the head judge or organizer decides. */
export const correctionSeed: readonly Correction[] = [
  {
    id: "c1",
    judge: "Lumen",
    entry: "Round 2 · Raze vs Nova",
    was: "Nova",
    now: "Raze",
    at: "2026-12-26T08:14:00Z",
  },
  {
    id: "c2",
    judge: "Mira K.",
    entry: "Solo Stage · Zeke · Technique",
    was: "6",
    now: "8",
    at: "2026-12-26T10:41:00Z",
  },
];

export type LogLine = { id: string; text: string; at: string };

/** The code a judge types at /judge. Same one the judge screen accepts in the preview. */
export const sampleEventCode = "482915";
