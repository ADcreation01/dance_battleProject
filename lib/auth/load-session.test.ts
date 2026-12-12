import { describe, expect, it } from "vitest";
import { roleViews } from "./access";
import { toSession } from "./load-session";

const base = {
  userId: "u1",
  email: "arnab.dutta@example.com",
  profileName: null,
  roles: [],
  staff: [],
  ownedEventIds: [],
  captainCrewIds: [],
};

describe("AUTH-2 session from database rows", () => {
  it("gives a new account the Audience view only", () => {
    const session = toSession(base);
    expect(roleViews(session).map((v) => v.id)).toEqual(["dancer"]);
  });

  it("uses the profile name, or makes one from the email", () => {
    expect(toSession({ ...base, profileName: "  Rudra  " }).name).toBe("Rudra");
    expect(toSession(base).name).toBe("Arnab Dutta");
    expect(toSession({ ...base, email: null }).name).toBe("Guest");
  });

  it("keeps the account roles and event staff roles it knows, and drops anything else", () => {
    const session = toSession({
      ...base,
      roles: [{ role: "organizer" }, { role: "wizard" }],
      staff: [
        { event_id: "e1", role: "judge" },
        { event_id: "e1", role: "owner-of-everything" },
      ],
    });
    expect(session.accountRoles).toEqual(["organizer"]);
    expect(session.staff).toEqual([{ eventId: "e1", role: "judge" }]);
  });

  it("shows the Judge and Organizer views to a judge who also runs events", () => {
    const session = toSession({
      ...base,
      roles: [{ role: "organizer" }],
      staff: [{ event_id: "e2", role: "head_judge" }],
      ownedEventIds: ["e1"],
    });
    expect(roleViews(session).map((v) => v.id)).toEqual(["dancer", "judge", "organizer"]);
  });
});
