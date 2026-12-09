import { describe, expect, it } from "vitest";
import { checkHealth } from "./health";

const fakeDb = (result: () => Promise<{ error: unknown }>) =>
  ({ from: () => ({ select: () => ({ limit: result }) }) }) as unknown as Parameters<
    typeof checkHealth
  >[0];

describe("OPS-1 health check for the daily keep-alive", () => {
  it("is ok when the database answers, even with no rows", async () => {
    expect(await checkHealth(fakeDb(async () => ({ error: null })))).toEqual({ ok: true });
  });

  it("fails with a plain reason when the database returns an error", async () => {
    const health = await checkHealth(fakeDb(async () => ({ error: { message: "boom" } })));
    expect(health).toEqual({ ok: false, reason: "The database returned an error." });
  });

  it("fails when the request itself throws, without leaking the error", async () => {
    const health = await checkHealth(
      fakeDb(async () => {
        throw new Error("secret host name");
      }),
    );
    expect(health).toEqual({ ok: false, reason: "The database could not be reached." });
  });
});
