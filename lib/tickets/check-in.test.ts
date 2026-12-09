import { describe, expect, it } from "vitest";
import {
  countCheckedIn,
  findTicket,
  normalizeCode,
  scan,
  undoCheckIn,
  type Ticket,
} from "./check-in";

const raze: Ticket = {
  code: "BK-WC26-0042",
  entryId: "bk-0042",
  name: "Raze",
  categoryId: "wc-1v1-breaking",
  approved: true,
};
const nova: Ticket = { ...raze, code: "BK-WC26-0043", entryId: "bk-0043", name: "Nova" };
const novaTwo: Ticket = { ...raze, code: "BK-WC26-0044", entryId: "bk-0044", name: "Nova Ray" };
const pending: Ticket = {
  ...raze,
  code: "BK-WC26-0050",
  entryId: "bk-0050",
  name: "Echo",
  approved: false,
};
const list = [raze, nova, pending];
const at = "2026-12-26T09:02:00Z";

describe("TIX-2 reading a code", () => {
  it("takes a plain code, a lower-case code and a ticket link", () => {
    expect(normalizeCode(" bk-wc26-0042 ")).toBe("BK-WC26-0042");
    expect(normalizeCode("https://battlekrew.example.workers.dev/t/BK-WC26-0042")).toBe(
      "BK-WC26-0042",
    );
  });

  it("finds a ticket by name when the QR will not scan, but never guesses between two", () => {
    expect(findTicket(list, "raz")?.code).toBe("BK-WC26-0042");
    expect(findTicket([raze, nova, novaTwo], "nova")).toBeUndefined();
  });
});

describe("TIX-2 the gate result", () => {
  it("is valid the first time and records who and when", () => {
    const { result, list: next } = scan(list, "BK-WC26-0042", "WC26", at, "Priya");
    expect(result.kind).toBe("valid");
    expect(next.find((t) => t.code === raze.code)).toMatchObject({
      checkedInAt: at,
      checkedInBy: "Priya",
    });
  });

  it("is already used the second time and keeps the first time", () => {
    const first = scan(list, "BK-WC26-0042", "WC26", at, "Priya");
    const second = scan(first.list, "BK-WC26-0042", "WC26", "2026-12-26T09:09:00Z", "Dev");
    expect(second.result.kind).toBe("already");
    expect(second.list).toBe(first.list);
    expect(second.result.kind === "already" && second.result.ticket.checkedInAt).toBe(at);
  });

  it("says not approved for an entry still waiting for payment approval", () => {
    expect(scan(list, "BK-WC26-0050", "WC26", at, "Priya").result.kind).toBe("not_approved");
  });

  it("says wrong event for a real-looking code from another event", () => {
    expect(scan(list, "BK-CC26-0057", "WC26", at, "Priya").result.kind).toBe("wrong_event");
  });

  it("says invalid for anything else", () => {
    expect(scan(list, "hello", "WC26", at, "Priya").result.kind).toBe("invalid");
    expect(scan(list, "BK-WC26-9999", "WC26", at, "Priya").result.kind).toBe("invalid");
  });
});

describe("TIX-3 check-in counts and undo", () => {
  it("counts per category and takes a check-in back", () => {
    const { list: checked } = scan(list, "BK-WC26-0042", "WC26", at, "Priya");
    expect(countCheckedIn(checked)).toEqual({ checkedIn: 1, total: 2 });
    expect(countCheckedIn(checked, "other")).toEqual({ checkedIn: 0, total: 0 });
    expect(countCheckedIn(undoCheckIn(checked, "BK-WC26-0042")).checkedIn).toBe(0);
  });

  it("lets a ticket be scanned again after an undo", () => {
    const { list: checked } = scan(list, "BK-WC26-0042", "WC26", at, "Priya");
    const again = scan(undoCheckIn(checked, "BK-WC26-0042"), "BK-WC26-0042", "WC26", at, "Priya");
    expect(again.result.kind).toBe("valid");
  });
});
