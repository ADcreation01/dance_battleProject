import { describe, expect, it } from "vitest";
import {
  expectedMonth,
  toArtists,
  toCounts,
  toLeads,
  toModeration,
  toOrganizers,
} from "./admin-rows";

describe("ADM-1 organizer applications", () => {
  it("ADM-1 puts waiting applications first, newest first", () => {
    const base = {
      city: "X",
      social: "@x",
      phone: "9876543210",
      upi_id: "a@b",
      decision_reason: null,
    };
    const list = toOrganizers([
      { ...base, id: "1", name: "Old", created_at: "2026-10-01T00:00:00Z", status: "approved" },
      {
        ...base,
        id: "2",
        name: "Newer pending",
        created_at: "2026-12-07T00:00:00Z",
        status: "pending",
      },
      {
        ...base,
        id: "3",
        name: "Older pending",
        created_at: "2026-12-01T00:00:00Z",
        status: "pending",
      },
      {
        ...base,
        id: "4",
        name: "Weird",
        created_at: "2026-12-09T00:00:00Z",
        status: "???",
        decision_reason: "No",
      },
    ]);
    expect(list.map((o) => o.id)).toEqual(["4", "2", "3", "1"]);
    expect(list[0]).toMatchObject({ status: "pending", reason: "No", phone: "9876543210" });
  });
});

describe("ADM-2 moderation list", () => {
  it("ADM-2 lists events and profiles with hidden ones first", () => {
    const items = toModeration(
      [{ id: "e1", title: "Jam", hidden: false, hidden_reason: null, organizer_id: "o1" }],
      [
        { id: "p1", name: "Nova", handle: "nova", hidden: true, hidden_reason: "Spam" },
        { id: "p2", name: "Raze", handle: null, hidden: false, hidden_reason: null },
      ],
      { o1: "Stage Night" },
    );
    expect(items.map((i) => i.id)).toEqual(["p1", "e1", "p2"]);
    expect(items[0]).toMatchObject({ kind: "Profile", owner: "@nova", reason: "Spam" });
    expect(items[1]).toMatchObject({ kind: "Event", owner: "Stage Night" });
    expect(items[2]!.owner).toBe("No handle yet");
  });
});

describe("ADM-3 artists", () => {
  it("ADM-3 shows unverified artists first and skips a role with no profile", () => {
    const list = toArtists(
      [
        { user_id: "a", verified: true },
        { user_id: "b", verified: false },
        { user_id: "gone", verified: false },
      ],
      [
        { id: "a", name: "Mira", city: "Bengaluru", styles: ["Contemporary"] },
        { id: "b", name: "Sly", city: null, styles: ["Locking", "Funk"] },
      ],
    );
    expect(list.map((a) => a.name)).toEqual(["Sly", "Mira"]);
    expect(list[0]).toMatchObject({ city: "", styles: "Locking, Funk" });
  });
});

describe("ADM-5 leads and ADM-4 counts", () => {
  it("ADM-5 puts new requests first and writes the month", () => {
    const row = {
      phone: "9876543210",
      organization: "",
      city: "Pune",
      event_type: "Battle",
      message: "",
    };
    const list = toLeads([
      {
        ...row,
        id: "1",
        name: "A",
        expected_date: "2027-02-14",
        status: "closed",
        created_at: "2026-12-08T00:00:00Z",
      },
      {
        ...row,
        id: "2",
        name: "B",
        expected_date: null,
        status: "new",
        created_at: "2026-12-01T00:00:00Z",
      },
    ]);
    expect(list.map((l) => l.id)).toEqual(["2", "1"]);
    expect(list[0]!.expected).toBe("No date yet");
    expect(list[1]!.expected).toBe("Feb 2027");
    expect(list[0]).toMatchObject({ phone: "9876543210", receivedAt: "2026-12-01T00:00:00Z" });
    expect(expectedMonth("2026-12-31")).toBe("Dec 2026");
  });

  it("ADM-4 formats the platform counts", () => {
    expect(toCounts({ users: 1284, events: 37, registrations: 2906, check_ins: 1911 })).toEqual([
      { label: "Users", value: "1,284" },
      { label: "Events", value: "37" },
      { label: "Registrations", value: "2,906" },
      { label: "Check-ins", value: "1,911" },
    ]);
  });
});
