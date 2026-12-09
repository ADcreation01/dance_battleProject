import { describe, expect, it } from "vitest";
import { deriveTicketToken, hashTicketToken, ticketLink, tokenFromScan } from "./token";

const secret = "test-secret-test-secret-test-secret-0123";
const ticketId = "11111111-2222-4333-8444-555555555555";

describe("TIX-1 QR token", () => {
  it("is the same every time for the same ticket, so the wallet can show it again", async () => {
    expect(await deriveTicketToken(secret, ticketId)).toBe(
      await deriveTicketToken(secret, ticketId),
    );
  });

  it("differs per ticket and per secret", async () => {
    const a = await deriveTicketToken(secret, ticketId);
    expect(await deriveTicketToken(secret, "11111111-2222-4333-8444-555555555556")).not.toBe(a);
    expect(await deriveTicketToken(secret + "x", ticketId)).not.toBe(a);
  });

  it("is 43 URL-safe characters", async () => {
    expect(await deriveTicketToken(secret, ticketId)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("refuses a short secret rather than make guessable tickets", async () => {
    await expect(deriveTicketToken("short", ticketId)).rejects.toThrow("TICKET_SECRET");
  });

  it("matches the HMAC-SHA256 value Node's crypto gives (so any runtime agrees)", async () => {
    // Worked out separately with: createHmac("sha256", secret).update(ticketId).digest("base64url")
    expect(await deriveTicketToken(secret, ticketId)).toBe(
      "VsnYb-lmrKnmdE_Ehv_wyzz_ABou4yE0-RYjTJmkjm0",
    );
  });
});

describe("TIX-1 stored hash", () => {
  it("is the 64-character sha256 of the token", async () => {
    const hash = await hashTicketToken("abc");
    expect(hash).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("TIX-2 scanned text", () => {
  it("finds the token in a ticket link or a pasted token", async () => {
    const token = await deriveTicketToken(secret, ticketId);
    const link = ticketLink("https://battlekrew.example.workers.dev/", token);
    expect(link).toBe(`https://battlekrew.example.workers.dev/t/${token}`);
    expect(tokenFromScan(link)).toBe(token);
    expect(tokenFromScan(` ${token} `)).toBe(token);
  });

  it("returns null for anything else", () => {
    expect(tokenFromScan("")).toBeNull();
    expect(tokenFromScan("https://example.com/t/short")).toBeNull();
    expect(tokenFromScan("BK-WC26-0042")).toBeNull();
  });
});
