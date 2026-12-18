// Sends the ticket emails that are due (PAY-2). Called by the mail route with the server's database
// client. One mail at a time, so a slow provider cannot pile up work, and a failure on one mail does
// not stop the others: it is recorded and the mail is tried again later (see finish_ticket_email).
import { type MailConfig, sendMail } from "./send";
import { parseDueMails, ticketEmail } from "./ticket-email";

/** The two database calls this needs; the real client and a test fake both fit. */
export type MailDb = {
  rpc(
    name: "claim_ticket_emails",
    args: { p_limit: number },
  ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
  rpc(
    name: "finish_ticket_email",
    args: { p_id: string; p_error?: string },
  ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

export type FlushResult = { claimed: number; sent: number; failed: number };

/**
 * Cloudflare's free plan allows 50 outside calls per request. One claim, then a send and a report per
 * mail: 15 mails use 31 calls, which leaves room. The next minute picks up the rest.
 */
export const FLUSH_BATCH = 15;

export async function flushTicketEmails(
  db: MailDb,
  config: MailConfig,
  appUrl: string,
  doFetch?: typeof fetch,
): Promise<FlushResult> {
  const claim = await db.rpc("claim_ticket_emails", { p_limit: FLUSH_BATCH });
  if (claim.error) throw new Error("Could not read the queued ticket emails.");
  const due = parseDueMails(claim.data);

  let sent = 0;
  let failed = 0;
  for (const mail of due) {
    try {
      await sendMail(config, ticketEmail(mail, appUrl), doFetch);
      await db.rpc("finish_ticket_email", { p_id: mail.id });
      sent++;
    } catch (error) {
      failed++;
      const reason = error instanceof Error ? error.message : "The mail could not be sent.";
      await db.rpc("finish_ticket_email", { p_id: mail.id, p_error: reason });
    }
  }
  return { claimed: due.length, sent, failed };
}
