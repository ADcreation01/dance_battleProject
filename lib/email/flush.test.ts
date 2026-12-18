import { describe, expect, it } from "vitest";
import { flushTicketEmails, type MailDb } from "./flush";
import { mailConfigFromEnv } from "./send";

const row = (n: number) => ({
  id: `11111111-2222-4333-8444-00000000000${n}`,
  ticket_id: `22222222-2222-4333-8444-00000000000${n}`,
  to_email: `dancer${n}@example.com`,
  name: `Dancer ${n}`,
  event_title: "Winter Clash",
  venue: "Hall",
  city: "Bengaluru",
  starts_at: "2026-12-26T05:30:00+00:00",
  category: "1v1 Open",
  entry_no: n,
});

function fakeDb(due: unknown, claimError = false) {
  const finished: { id: string; error?: string }[] = [];
  const db = {
    rpc: async (name: string, args: Record<string, string>) => {
      if (name === "claim_ticket_emails") {
        return claimError ? { data: null, error: { message: "boom" } } : { data: due, error: null };
      }
      finished.push({ id: args.p_id!, error: args.p_error });
      return { data: null, error: null };
    },
  } as unknown as MailDb;
  return { db, finished };
}

const config = mailConfigFromEnv({ MAIL_FROM: "a@x.com", BREVO_API_KEY: "k" })!;

describe("PAY-2 sending the queued ticket emails", () => {
  it("sends each due mail and reports it as sent", async () => {
    const { db, finished } = fakeDb([row(1), row(2)]);
    const bodies: string[] = [];
    const doFetch = (async (_url: string, init: RequestInit) => {
      bodies.push(init.body as string);
      return new Response("{}", { status: 201 });
    }) as unknown as typeof fetch;
    const result = await flushTicketEmails(db, config, "https://app.example.com", doFetch);
    expect(result).toEqual({ claimed: 2, sent: 2, failed: 0 });
    expect(finished).toEqual([
      { id: row(1).id, error: undefined },
      { id: row(2).id, error: undefined },
    ]);
    expect(bodies[0]).toContain("dancer1@example.com");
    expect(bodies[1]).toContain("dancer2@example.com");
  });

  it("records a failure with its reason and still sends the other mails", async () => {
    const { db, finished } = fakeDb([row(1), row(2)]);
    let call = 0;
    const doFetch = (async () =>
      new Response("{}", { status: ++call === 1 ? 500 : 201 })) as unknown as typeof fetch;
    const result = await flushTicketEmails(db, config, "https://a.example", doFetch);
    expect(result).toEqual({ claimed: 2, sent: 1, failed: 1 });
    expect(finished[0]).toEqual({
      id: row(1).id,
      error: "The mail service refused the mail (status 500).",
    });
    expect(finished[1]).toEqual({ id: row(2).id, error: undefined });
  });

  it("does nothing when no mail is due", async () => {
    const { db, finished } = fakeDb([]);
    const doFetch = (async () => {
      throw new Error("must not send");
    }) as unknown as typeof fetch;
    expect(await flushTicketEmails(db, config, "https://a.example", doFetch)).toEqual({
      claimed: 0,
      sent: 0,
      failed: 0,
    });
    expect(finished).toEqual([]);
  });

  it("stops with an error when the queue cannot be read, instead of pretending it is empty", async () => {
    const { db } = fakeDb(null, true);
    await expect(flushTicketEmails(db, config, "https://a.example")).rejects.toThrow(
      "Could not read",
    );
  });

  it("stops when the database answers with something that is not a list of mails", async () => {
    const { db } = fakeDb({ nope: true });
    await expect(flushTicketEmails(db, config, "https://a.example")).rejects.toThrow();
  });
});
