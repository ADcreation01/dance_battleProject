/**
 * Who may open which screen. Follows the PRD roles and the permissions table in the feature plan.
 *
 * This decides what the app shows. It is not the security boundary: from step 4, row-level
 * security and the SQL functions re-check the caller's role for every read and write.
 */

/** Held by the account. Every logged-in account starts as a plain audience member. */
export type AccountRole = "artist" | "organizer" | "super_admin";

/** Held for one event, through an invite or the event code. */
export type EventRole = "judge" | "head_judge" | "approver" | "gate" | "host" | "co_organizer";

export type Session = {
  userId: string;
  name: string;
  accountRoles: readonly AccountRole[];
  /** Events run by this person's own organizer account. */
  ownedEventIds: readonly string[];
  staff: readonly { eventId: string; role: EventRole }[];
  captainCrewIds: readonly string[];
};

export type EventTool = "manage" | "payments" | "gate" | "control" | "judge";

export type Access =
  | "account"
  | "artist"
  | "organizer"
  | "staff"
  | "admin"
  | { tool: EventTool; eventId: string }
  | { crewId: string };

const ownerTools: readonly EventTool[] = ["manage", "payments", "gate", "control"];

const staffTools: Record<EventRole, readonly EventTool[]> = {
  co_organizer: ownerTools,
  approver: ["payments"],
  gate: ["gate"],
  host: ["control"],
  judge: ["judge"],
  head_judge: ["judge"],
};

const doorStaff: readonly EventRole[] = ["approver", "gate", "host"];

export function can(session: Session | null, access: Access): boolean {
  if (!session) return false;

  if (typeof access === "object") {
    if ("crewId" in access) return session.captainCrewIds.includes(access.crewId);
    const { tool, eventId } = access;
    if (ownerTools.includes(tool) && session.ownedEventIds.includes(eventId)) return true;
    return session.staff.some((s) => s.eventId === eventId && staffTools[s.role].includes(tool));
  }

  switch (access) {
    case "account":
      return true;
    case "artist":
      return session.accountRoles.includes("artist");
    case "organizer":
      return (
        session.accountRoles.includes("organizer") ||
        session.staff.some((s) => s.role === "co_organizer")
      );
    case "staff":
      return session.staff.some((s) => doorStaff.includes(s.role));
    case "admin":
      return session.accountRoles.includes("super_admin");
  }
}

export type RoleViewId = "dancer" | "judge" | "organizer" | "staff" | "artist" | "admin";

export type RoleView = { id: RoleViewId; label: string; hint: string; href: string };

const views: Record<RoleViewId, Omit<RoleView, "id">> = {
  dancer: { label: "Audience", hint: "Events, tickets, results", href: "/dancer" },
  judge: { label: "Judge", hint: "Vote and score during the event", href: "/judge" },
  organizer: { label: "Organizer", hint: "Run your events", href: "/organizer" },
  staff: { label: "Event staff", hint: "Payments, gate and show control", href: "/staff" },
  artist: { label: "Artist", hint: "Your portfolio", href: "/artist" },
  admin: { label: "Admin", hint: "Approvals and moderation", href: "/admin" },
};

/** ADM-1: the super admin account holds no other role, so it has no audience or organizer screens. */
export const isAdminOnly = (session: Session | null) => !!session && can(session, "admin");

/** AUTH-2: the role pill lists only the roles this account holds. */
export function roleViews(session: Session): RoleView[] {
  if (isAdminOnly(session)) return [{ id: "admin", ...views.admin }];
  const judges = session.staff.some((s) => s.role === "judge" || s.role === "head_judge");
  const held: Record<RoleViewId, boolean> = {
    dancer: true,
    judge: judges,
    organizer: can(session, "organizer"),
    staff: can(session, "staff"),
    artist: can(session, "artist"),
    admin: can(session, "admin"),
  };
  return (Object.keys(views) as RoleViewId[])
    .filter((id) => held[id])
    .map((id) => ({ id, ...views[id] }));
}

/**
 * The role the pill shows on pages that belong to no role of their own: the one the person chose, if
 * they still hold it; otherwise Artist for an artist who never chose, so an account that already has
 * an artist profile reads Artist everywhere without a first click.
 */
export function pillRole(views: readonly RoleView[], chosen: RoleViewId | null): RoleViewId | null {
  if (chosen && views.some((v) => v.id === chosen)) return chosen;
  return views.some((v) => v.id === "artist") ? "artist" : null;
}

/**
 * Which role the current page belongs to, for the pill label. A page that belongs to no role of its
 * own (events, tickets, public profiles) shows the role the person chose last, when they hold it.
 */
export function activeView(pathname: string, chosen?: RoleViewId | null): RoleViewId {
  const first = pathname.split("/")[1];
  switch (first) {
    case "judge":
      return "judge";
    case "organizer":
      return "organizer";
    case "staff":
    case "gate":
    case "control":
    case "mc":
      return "staff";
    case "artist":
      return "artist";
    case "admin":
      return "admin";
    default:
      return chosen ?? "dancer";
  }
}

/** Keeps the "return here after login" address inside this site. */
export function safeNext(next: string | null | undefined, fallback = "/dancer"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f]/.test(next)) {
    return fallback;
  }
  return next;
}

/**
 * The entry the pill shows as current. The organizer team runs the gate, control and MC screens
 * without holding a door-staff role, so there they read Organizer and not Audience.
 */
export function currentView(
  views: readonly RoleView[],
  pathname: string,
  chosen: RoleViewId | null,
): RoleView | undefined {
  const wanted = activeView(pathname, chosen);
  return (
    views.find((v) => v.id === wanted) ??
    (wanted === "staff" ? views.find((v) => v.id === "organizer") : undefined) ??
    views[0]
  );
}
