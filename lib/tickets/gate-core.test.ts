import { describe, expect, it, vi } from "vitest";
import { checkIn, checkInByHash, syncCheckIns, toScanResult, undoCheckIn } from "./gate-core";
import { deriveTicketToken, hashTicketToken, ticketLink } from "./token";

const secret = "test-secret-test-secret-test-secret-0123";
const ticketId = "11111111-2222-4333-8444-555555555555";
const event = "99999999-2222-4333-8444-555555555555";

const fakeDb = (reply: { data: unknown; error: { code: string; message: string } | null }) => {
  const rpc = vi.fn().mockResolvedValue(reply);
  return { db: { rpc } as never, rpc };
};
const link = async () =>
  ticketLink("https://app.example.dev", await deriveTicketToken(secret, ticketId));

describe("TIX-2 check in", () => {
  it("hashes a scanned ticket link before the database sees it", async () => {
    const { db, rpc } = fakeDb({ data: { result: "valid", name: "Asha" }, error: null });
    const scanned = await link();
    const result = await checkIn(db, { eventId: event, scan: scanned });
    expect(result).toEqual({ ok: true, data: { result: "valid", name: "Asha" } });
    const expected = await hashTicketToken(await deriveTicketToken(secret, ticketId));
    expect(rpc).toHaveBeenCalledWith("check_in", { p_event: event, p_token_hash: expected });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain(await deriveTicketToken(secret, ticketId));
  });

  it("calls anything that is not a ticket invalid without asking the database", async () => {
    const { db, rpc } = fakeDb({ data: null, error: null });
    expect(await checkIn(db, { eventId: event, scan: "https://example.com/hello" })).toEqual({
      ok: true,
      data: { result: "invalid" },
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("passes on the database's refusal for someone not on the gate team", async () => {
    const { db } = fakeDb({
      data: null,
      error: { code: "42501", message: "You are not on the gate team for this event." },
    });
    expect(await checkIn(db, { eventId: event, scan: await link() })).toEqual({
      ok: false,
      message: "You are not on the gate team for this event.",
    });
  });
});

describe("TIX-2 undo", () => {
  it("hashes the token for the undo too", async () => {
    const { db, rpc } = fakeDb({ data: null, error: null });
    await undoCheckIn(db, { eventId: event, scan: await link() });
    expect(rpc.mock.calls[0]![1].p_token_hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("asks for another scan when it is not a ticket", async () => {
    const { db } = fakeDb({ data: null, error: null });
    const r = await undoCheckIn(db, { eventId: event, scan: "nope" });
    expect(r.ok).toBe(false);
  });
});

describe("TIX-3 offline sync", () => {
  it("sends hashes with their scan times and counts unreadable scans as skipped", async () => {
    const { db, rpc } = fakeDb({ data: { applied: 1, skipped: 0 }, error: null });
    const result = await syncCheckIns(db, {
      eventId: event,
      scans: [
        { scan: await link(), scannedAt: "2026-12-26T09:14:00Z" },
        { scan: "garbage", scannedAt: "2026-12-26T09:15:00Z" },
      ],
    });
    expect(result).toEqual({ ok: true, data: { applied: 1, skipped: 1 } });
    const items = rpc.mock.calls[0]![1].p_items;
    expect(items).toHaveLength(1);
    expect(items[0].scanned_at).toBe("2026-12-26T09:14:00Z");
    expect(items[0].token_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses more than 500 scans", async () => {
    const { db, rpc } = fakeDb({ data: null, error: null });
    const scans = Array.from({ length: 501 }, () => ({
      scan: "x",
      scannedAt: "2026-12-26T09:14:00Z",
    }));
    expect((await syncCheckIns(db, { eventId: event, scans })).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("TIX-2 what the gate screen shows", () => {
  it("maps every answer from check_in", () => {
    expect(
      toScanResult({ result: "valid", name: "Asha", category: "1v1", at: "2026-12-26T09:00:00Z" }),
    ).toMatchObject({
      kind: "valid",
      ticket: { name: "Asha", categoryName: "1v1", checkedInAt: "2026-12-26T09:00:00Z" },
    });
    expect(toScanResult({ result: "already", name: "Asha", at: "2026-12-26T09:00:00Z" }).kind).toBe(
      "already",
    );
    expect(toScanResult({ result: "not_approved", name: "Asha" })).toMatchObject({
      kind: "not_approved",
      ticket: { approved: false },
    });
    expect(toScanResult({ result: "wrong_event" })).toEqual({ kind: "wrong_event" });
    expect(toScanResult({ result: "invalid" })).toEqual({ kind: "invalid" });
  });

  it("checks a ticket picked from the list by its hash", async () => {
    const { db, rpc } = fakeDb({ data: { result: "valid" }, error: null });
    await checkInByHash(db, event, "a".repeat(64));
    expect(rpc).toHaveBeenCalledWith("check_in", { p_event: event, p_token_hash: "a".repeat(64) });
  });
});
