import { describe, expect, it } from "vitest";
import { fail, fromDbError, ok } from "./result";

describe("server action results", () => {
  it("wraps data and messages", () => {
    expect(ok(5)).toEqual({ ok: true, data: 5 });
    expect(fail("No")).toEqual({ ok: false, message: "No" });
  });

  it("passes on the plain messages the SQL functions raise", () => {
    expect(fromDbError({ code: "P0001", message: "This category is full." })).toEqual(
      fail("This category is full."),
    );
    expect(fromDbError({ code: "P0002", message: "We could not find your entry." })).toEqual(
      fail("We could not find your entry."),
    );
    expect(
      fromDbError({ code: "42501", message: "You are not on the approver team for this event." }),
    ).toEqual(fail("You are not on the approver team for this event."));
  });

  it("does not show database wording, and says what to do", () => {
    const denied = fromDbError({ code: "42501", message: "permission denied for function x" });
    expect(denied.ok).toBe(false);
    expect(!denied.ok && denied.message).toMatch(/Log in with the right account/);
    const other = fromDbError({
      code: "23505",
      message: 'duplicate key value violates unique constraint "tickets_token_hash_key"',
    });
    expect(!other.ok && other.message).toBe(
      "Something went wrong on our side. Try again in a moment.",
    );
    expect(JSON.stringify(other)).not.toMatch(/tickets_token_hash_key/);
  });
});
