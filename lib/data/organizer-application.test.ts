import { describe, expect, it, vi } from "vitest";
import { NO_CONNECTION } from "@/lib/actions/result";
import type { Db } from "@/lib/supabase/client";
import { applyAsOrganizer, fetchMyApplication } from "./organizer-application";

const application = {
  name: "Floor Theory",
  city: "Delhi",
  phone: "9845012399",
  social: "@floortheory",
  upiId: "floor@oksbi",
};

type DbError = { code?: string; message: string };

function writer(error: DbError | null) {
  const insert = vi.fn().mockResolvedValue({ error });
  const from = vi.fn(() => ({ insert }));
  return { db: { from } as unknown as Db, from, insert };
}

function reader(data: unknown, error: DbError | null = null) {
  const eq = vi.fn(() => ({ maybeSingle: () => Promise.resolve({ data, error }) }));
  const db = { from: () => ({ select: () => ({ eq }) }) } as unknown as Db;
  return { db, eq };
}

describe("ORG-1: sending an organizer application", () => {
  it("saves the form for the logged-in person and leaves the status to the database", async () => {
    const { db, from, insert } = writer(null);
    expect(await applyAsOrganizer(db, "user-1", application)).toEqual({ ok: true, data: "sent" });
    expect(from).toHaveBeenCalledWith("organizers");
    expect(insert).toHaveBeenCalledWith({
      owner_id: "user-1",
      name: "Floor Theory",
      city: "Delhi",
      phone: "9845012399",
      social: "@floortheory",
      upi_id: "floor@oksbi",
    });
  });

  it("answers 'already' to a second application from the same account", async () => {
    const { db } = writer({ code: "23505", message: "duplicate key value" });
    expect(await applyAsOrganizer(db, "user-1", application)).toEqual({
      ok: true,
      data: "already",
    });
  });

  it("says what to do when the database refuses the write", async () => {
    const { db } = writer({ code: "42501", message: "new row violates row-level security" });
    const result = await applyAsOrganizer(db, "someone-else", application);
    expect(result.ok === false && result.message).toMatch(/Log in with the right account/);
  });

  it("does not show a database message meant for developers", async () => {
    const { db } = writer({ code: "23514", message: 'violates check constraint "organizers_x"' });
    const result = await applyAsOrganizer(db, "user-1", application);
    expect(result.ok === false && result.message).not.toMatch(/constraint/);
  });

  it("asks to check the connection when the request never arrived", async () => {
    const { db } = writer({ code: "", message: "TypeError: Failed to fetch" });
    expect(await applyAsOrganizer(db, "user-1", application)).toEqual({
      ok: false,
      message: NO_CONNECTION,
    });
  });
});

describe("ORG-1: where my application stands", () => {
  it("reads only the person's own row", async () => {
    const { db, eq } = reader({ name: "Floor Theory", status: "rejected", decision_reason: "No" });
    expect(await fetchMyApplication(db, "user-1")).toEqual({
      name: "Floor Theory",
      status: "rejected",
      reason: "No",
    });
    expect(eq).toHaveBeenCalledWith("owner_id", "user-1");
  });

  it("is null before applying", async () => {
    expect(await fetchMyApplication(reader(null).db, "user-1")).toBeNull();
  });

  it("throws when the row cannot be read, so the form is not shown by mistake", async () => {
    const { db } = reader(null, { message: "TypeError: Failed to fetch" });
    await expect(fetchMyApplication(db, "user-1")).rejects.toBeTruthy();
  });
});
