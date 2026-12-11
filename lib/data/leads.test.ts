import { describe, expect, it, vi } from "vitest";
import { NO_CONNECTION } from "@/lib/actions/result";
import type { Db } from "@/lib/supabase/client";
import type { Lead } from "@/lib/validation/lead";
import { sendLead } from "./leads";

const lead: Lead = {
  name: "Meera",
  phone: "9845012345",
  city: "Bengaluru",
  organization: "",
  eventType: "Battle",
  expectedDate: "",
  message: "",
  website: "",
};

function fake(error: { code?: string; message: string } | null) {
  const rpc = vi.fn().mockResolvedValue({ error });
  return { db: { rpc } as unknown as Db, rpc };
}

describe("PUB-4: sending the Talk to us form", () => {
  it("calls submit_lead, with no date when none was picked", async () => {
    const { db, rpc } = fake(null);
    expect(await sendLead(db, lead)).toEqual({ ok: true, data: null });
    expect(rpc).toHaveBeenCalledWith("submit_lead", {
      p_name: "Meera",
      p_phone: "9845012345",
      p_city: "Bengaluru",
      p_organization: "",
      p_event_type: "Battle",
      p_expected_date: null,
      p_message: "",
      p_website: "",
    });
  });

  it("passes on the date and the honeypot, which the database checks", async () => {
    const { db, rpc } = fake(null);
    await sendLead(db, { ...lead, expectedDate: "2027-02-14", website: "http://spam.example" });
    expect(rpc).toHaveBeenCalledWith(
      "submit_lead",
      expect.objectContaining({
        p_expected_date: "2027-02-14",
        p_website: "http://spam.example",
      }),
    );
  });

  it("shows the hourly limit message as the database wrote it", async () => {
    const message = "We already have your request. We will call you soon.";
    expect(await sendLead(fake({ code: "54000", message }).db, lead)).toEqual({
      ok: false,
      message,
    });
  });

  it("does not show a database message meant for developers", async () => {
    const result = await sendLead(fake({ code: "23514", message: "check constraint" }).db, lead);
    expect(result.ok === false && result.message).not.toMatch(/constraint/);
  });

  it("asks to check the connection when the request never arrived", async () => {
    const { db } = fake({ code: "", message: "TypeError: Failed to fetch" });
    expect(await sendLead(db, lead)).toEqual({ ok: false, message: NO_CONNECTION });
  });
});
