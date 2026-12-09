import { describe, expect, it, vi } from "vitest";
import { deriveTicketToken, hashTicketToken } from "@/lib/tickets/token";
import {
  approvePayment,
  PROOF_LINK_SECONDS,
  proofUrl,
  rejectPayment,
  submitPayment,
  undoPaymentDecision,
  walletLink,
} from "./actions-core";

const secret = "test-secret-test-secret-test-secret-0123";
const uuid = "11111111-2222-4333-8444-555555555555";

type Reply = { data: unknown; error: { code: string; message: string } | null };
const fakeDb = (reply: Reply = { data: null, error: null }) => {
  const rpc = vi.fn().mockResolvedValue(reply);
  const createSignedUrl = vi
    .fn()
    .mockResolvedValue({ data: { signedUrl: "https://x/y" }, error: null });
  const from = vi.fn().mockReturnValue({ createSignedUrl });
  return { db: { rpc, storage: { from } } as never, rpc, createSignedUrl, from };
};

describe("PAY-2, TIX-1 approve a payment", () => {
  it("sends the database the ticket id and the hash of the token, never the token or the secret", async () => {
    const { db, rpc } = fakeDb({ data: uuid, error: null });
    const result = await approvePayment(db, secret, { paymentId: uuid });
    expect(result).toEqual({ ok: true, data: { ticketId: uuid } });

    const [name, args] = rpc.mock.calls[0]!;
    expect(name).toBe("approve_payment");
    expect(args.p_payment).toBe(uuid);
    // The hash is the sha256 of the token the wallet will derive for that same ticket id.
    expect(args.p_token_hash).toBe(
      await hashTicketToken(await deriveTicketToken(secret, args.p_ticket)),
    );
    const sent = JSON.stringify(args);
    expect(sent).not.toContain(secret);
    expect(sent).not.toContain(await deriveTicketToken(secret, args.p_ticket));
  });

  it("refuses a bad payment id without calling the database", async () => {
    const { db, rpc } = fakeDb();
    const result = await approvePayment(db, secret, { paymentId: "nope" });
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("shows the database's plain message when the caller may not approve", async () => {
    const { db } = fakeDb({
      data: null,
      error: { code: "42501", message: "You are not on the approver team for this event." },
    });
    expect(await approvePayment(db, secret, { paymentId: uuid })).toEqual({
      ok: false,
      message: "You are not on the approver team for this event.",
    });
  });
});

describe("PAY-2 reject and undo", () => {
  it("passes the trimmed reason", async () => {
    const { db, rpc } = fakeDb();
    expect(await rejectPayment(db, { paymentId: uuid, reason: "  Duplicate UTR " })).toEqual({
      ok: true,
      data: null,
    });
    expect(rpc).toHaveBeenCalledWith("reject_payment", {
      p_payment: uuid,
      p_reason: "Duplicate UTR",
    });
  });

  it("will not reject without a reason", async () => {
    const { db, rpc } = fakeDb();
    const result = await rejectPayment(db, { paymentId: uuid, reason: "" });
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("undoes a decision", async () => {
    const { db, rpc } = fakeDb();
    expect((await undoPaymentDecision(db, { paymentId: uuid })).ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("undo_payment_decision", { p_payment: uuid });
  });
});

describe("PAY-1 submit a payment", () => {
  it("sends digits only and the screenshot path", async () => {
    const { db, rpc } = fakeDb({ data: uuid, error: null });
    const result = await submitPayment(db, {
      entryId: uuid,
      utr: "4021 8873 6612",
      proofPath: `${uuid}/proof.jpg`,
    });
    expect(result).toEqual({ ok: true, data: { paymentId: uuid } });
    expect(rpc).toHaveBeenCalledWith("submit_payment", {
      p_entry: uuid,
      p_utr: "402188736612",
      p_proof_path: `${uuid}/proof.jpg`,
    });
  });

  it("does not leak a database error", async () => {
    const { db } = fakeDb({
      data: null,
      error: { code: "23505", message: 'duplicate key "payments_one_active"' },
    });
    const result = await submitPayment(db, {
      entryId: uuid,
      utr: "402188736612",
      proofPath: `${uuid}/a.jpg`,
    });
    expect(JSON.stringify(result)).not.toContain("payments_one_active");
  });
});

describe("PAY-2 screenshot link", () => {
  it("is signed for 5 minutes", async () => {
    const { db, createSignedUrl, from } = fakeDb();
    expect(await proofUrl(db, { proofPath: `${uuid}/proof.jpg` })).toEqual({
      ok: true,
      data: { url: "https://x/y" },
    });
    expect(from).toHaveBeenCalledWith("payment-proofs");
    expect(createSignedUrl).toHaveBeenCalledWith(`${uuid}/proof.jpg`, PROOF_LINK_SECONDS);
    expect(PROOF_LINK_SECONDS).toBeLessThanOrEqual(300);
  });
});

describe("TIX-1 wallet QR", () => {
  it("makes the QR link from the ticket id the database gives the owner", async () => {
    const { db } = fakeDb({ data: uuid, error: null });
    const result = await walletLink(db, secret, "https://app.example.dev/", { entryId: uuid });
    const token = await deriveTicketToken(secret, uuid);
    expect(result).toEqual({ ok: true, data: { link: `https://app.example.dev/t/${token}` } });
  });

  it("gives nothing to someone who does not own the entry", async () => {
    const { db } = fakeDb({
      data: null,
      error: { code: "P0002", message: "We could not find your ticket." },
    });
    expect(await walletLink(db, secret, "https://app.example.dev", { entryId: uuid })).toEqual({
      ok: false,
      message: "We could not find your ticket.",
    });
  });
});
