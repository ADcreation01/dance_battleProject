import { describe, expect, it } from "vitest";
import { findPreviewAccount } from "@/lib/mock/accounts";
import {
  activeView,
  can,
  pillRole,
  roleViews,
  safeNext,
  type EventTool,
  type Session,
  currentView,
  type RoleView,
} from "./access";

const session = (id: string): Session => findPreviewAccount(id)!.session;
const tools: EventTool[] = ["manage", "payments", "gate", "control", "judge"];

describe("permissions table: event tools", () => {
  it.each<[string, EventTool[]]>([
    ["organizer", ["manage", "payments", "gate", "control"]],
    ["approver", ["payments"]],
    ["gate", ["gate"]],
    ["host", ["control"]],
    ["judge", ["judge"]],
    ["dancer", []],
    ["admin", []],
  ])("%s can use only their own tools", (id, allowed) => {
    const used = tools.filter((tool) => can(session(id), { tool, eventId: "winter-clash" }));
    expect(used).toEqual(allowed);
  });

  it.each(["organizer", "approver", "gate", "host", "judge"])(
    "%s has no access to another event",
    (id) => {
      const used = tools.filter((tool) => can(session(id), { tool, eventId: "cypher-city-3" }));
      expect(used).toEqual([]);
    },
  );

  it("gives a co-organizer the organizer tools but not the judge screen", () => {
    const coOrganizer: Session = {
      ...session("dancer"),
      staff: [{ eventId: "e1", role: "co_organizer" }],
    };
    const used = tools.filter((tool) => can(coOrganizer, { tool, eventId: "e1" }));
    expect(used).toEqual(["manage", "payments", "gate", "control"]);
    expect(can(coOrganizer, "organizer")).toBe(true);
  });

  it("refuses everything to a visitor", () => {
    expect(can(null, "account")).toBe(false);
    expect(can(null, { tool: "judge", eventId: "winter-clash" })).toBe(false);
  });

  it("lets only the captain manage a crew", () => {
    expect(can(session("dancer"), { crewId: "rhythm-republic" })).toBe(true);
    expect(can(session("judge"), { crewId: "rhythm-republic" })).toBe(false);
  });
});

describe("AUTH-2 role switcher", () => {
  it.each([
    ["dancer", ["dancer"]],
    ["judge", ["dancer", "judge", "artist"]],
    ["organizer", ["dancer", "organizer"]],
    ["approver", ["dancer", "staff"]],
    ["gate", ["dancer", "staff"]],
    ["host", ["dancer", "staff"]],
    ["admin", ["admin"]],
  ])("shows %s only the roles they hold", (id, expected) => {
    expect(roleViews(session(id)).map((v) => v.id)).toEqual(expected);
  });

  it("labels the pill from the page", () => {
    expect(activeView("/judge/winter-clash")).toBe("judge");
    expect(activeView("/gate/winter-clash")).toBe("staff");
    expect(activeView("/dancer/tickets")).toBe("dancer");
    expect(activeView("/mc/winter-clash")).toBe("staff");
  });

  it("LIVE-5 reads Organizer, not Audience, on show screens for the organizer team", () => {
    const view = (id: string, label: string) => ({ id, label, hint: "", href: "/" });
    const team = [view("dancer", "Audience"), view("organizer", "Organizer")] as RoleView[];
    for (const path of ["/mc/e1", "/control/e1", "/gate/e1"]) {
      expect(currentView(team, path, null)?.id).toBe("organizer");
    }
    const host = [view("dancer", "Audience"), view("staff", "Event staff")] as RoleView[];
    expect(currentView(host, "/mc/e1", null)?.id).toBe("staff");
    expect(currentView(team, "/events", null)?.id).toBe("dancer");
  });

  it("defaults the pill to Artist for an artist who never chose, and keeps a later choice", () => {
    const views = roleViews(session("judge"));
    expect(pillRole(views, null)).toBe("artist");
    expect(pillRole(views, "dancer")).toBe("dancer");
    expect(pillRole(views, "organizer")).toBe("artist");
    expect(pillRole(roleViews(session("dancer")), null)).toBeNull();
  });

  it("shows the role the person chose on pages that belong to no role of their own", () => {
    expect(activeView("/dancer/tickets", "artist")).toBe("artist");
    expect(activeView("/profile/raze", "artist")).toBe("artist");
    expect(activeView("/events", null)).toBe("dancer");
    // A role's own screens still win over the choice.
    expect(activeView("/judge/winter-clash", "artist")).toBe("judge");
  });
});

describe("AUTH-1 return address after login", () => {
  it("keeps a path on this site", () => {
    expect(safeNext("/judge/winter-clash")).toBe("/judge/winter-clash");
  });

  it.each([null, "", "https://example.com", "//example.com", "/\\example.com", "/\texample.com"])(
    "rejects %j",
    (next) => {
      expect(safeNext(next)).toBe("/dancer");
    },
  );
});
