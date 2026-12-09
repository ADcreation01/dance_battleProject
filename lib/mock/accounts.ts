// Preview accounts, one per role, so every screen can be reviewed before real login exists.
import type { Session } from "@/lib/auth/access";

export type PreviewAccount = { id: string; label: string; hint: string; session: Session };

const base = { accountRoles: [], ownedEventIds: [], staff: [], captainCrewIds: [] } as const;
const event = "winter-clash";

export const previewAccounts: readonly PreviewAccount[] = [
  {
    id: "all",
    label: "All roles",
    hint: "One account holding every role",
    session: {
      userId: "u-all",
      name: "Demo",
      accountRoles: ["artist", "organizer", "super_admin"],
      ownedEventIds: [event],
      staff: [
        { eventId: event, role: "head_judge" },
        { eventId: event, role: "gate" },
      ],
      captainCrewIds: ["rhythm-republic"],
    },
  },
  {
    id: "dancer",
    label: "Dancer",
    hint: "Raze, captain of Rhythm Republic",
    session: { ...base, userId: "u-raze", name: "Raze", captainCrewIds: ["rhythm-republic"] },
  },
  {
    id: "judge",
    label: "Judge",
    hint: "Kaizen, head judge at Winter Clash",
    session: {
      ...base,
      userId: "u-kaizen",
      name: "Kaizen",
      accountRoles: ["artist"],
      staff: [{ eventId: event, role: "head_judge" }],
    },
  },
  {
    id: "organizer",
    label: "Organizer",
    hint: "Stage Night Collective",
    session: {
      ...base,
      userId: "u-org",
      name: "Meera",
      accountRoles: ["organizer"],
      ownedEventIds: [event],
    },
  },
  {
    id: "approver",
    label: "Payment approver",
    hint: "Staff at Winter Clash",
    session: {
      ...base,
      userId: "u-approver",
      name: "Arjun",
      staff: [{ eventId: event, role: "approver" }],
    },
  },
  {
    id: "gate",
    label: "Gate staff",
    hint: "Staff at Winter Clash",
    session: {
      ...base,
      userId: "u-gate",
      name: "Priya",
      staff: [{ eventId: event, role: "gate" }],
    },
  },
  {
    id: "host",
    label: "Host / MC",
    hint: "Staff at Winter Clash",
    session: { ...base, userId: "u-host", name: "Dev", staff: [{ eventId: event, role: "host" }] },
  },
  {
    id: "admin",
    label: "Super admin",
    hint: "Battlekrew team",
    session: { ...base, userId: "u-admin", name: "Team", accountRoles: ["super_admin"] },
  },
];

export const findPreviewAccount = (id: string) => previewAccounts.find((a) => a.id === id);
