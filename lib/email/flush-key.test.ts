import { describe, expect, it } from "vitest";
import { isMailFlushKey, mailFlushKey } from "./flush-key";

const secret = "test-secret-test-secret-test-secret-0123";

describe("PAY-2 the key that starts the mail sending", () => {
  it("is the same every time for the same secret, and differs per secret", async () => {
    expect(await mailFlushKey(secret)).toBe(await mailFlushKey(secret));
    expect(await mailFlushKey(secret + "x")).not.toBe(await mailFlushKey(secret));
    expect(await mailFlushKey(secret)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is not the QR token of any ticket", async () => {
    const { deriveTicketToken } = await import("@/lib/tickets/token");
    expect(await mailFlushKey(secret)).not.toBe(await deriveTicketToken(secret, "mail-flush"));
  });

  it("accepts only the right key", async () => {
    const key = await mailFlushKey(secret);
    expect(await isMailFlushKey(key, secret)).toBe(true);
    expect(await isMailFlushKey(key.slice(0, -1) + (key.endsWith("0") ? "1" : "0"), secret)).toBe(
      false,
    );
    expect(await isMailFlushKey(key.slice(1), secret)).toBe(false);
    expect(await isMailFlushKey("", secret)).toBe(false);
    expect(await isMailFlushKey(null, secret)).toBe(false);
    expect(await isMailFlushKey(await mailFlushKey(secret + "x"), secret)).toBe(false);
  });

  it("refuses a short secret", async () => {
    await expect(mailFlushKey("short")).rejects.toThrow("TICKET_SECRET");
  });
});
