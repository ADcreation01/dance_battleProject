// The ticket email (PAY-2, TIX-1). Plain words, short, and a link to the ticket wallet. It carries no
// QR token: the QR is shown in the wallet after login, so a forwarded email cannot give away a ticket.
import * as z from "zod/mini";
import { formatDate, formatTime } from "@/lib/format";

/** One due mail, as `claim_ticket_emails` returns it. */
export const dueMail = z.object({
  id: z.uuid(),
  ticket_id: z.uuid(),
  to_email: z.string().check(z.maxLength(254), z.regex(/^[^\s@]+@[^\s@]+$/)),
  name: z.string(),
  event_title: z.string(),
  venue: z.string(),
  city: z.string(),
  starts_at: z.string(),
  category: z.string(),
  entry_no: z.number(),
});
export type DueMail = z.infer<typeof dueMail>;

/** Reads the function's answer. Anything that is not a list of mails is an error, not an empty list. */
export function parseDueMails(value: unknown): DueMail[] {
  return z.parse(z.array(dueMail), value);
}

export type MailMessage = {
  to: { email: string; name: string };
  subject: string;
  text: string;
  html: string;
};

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** The number printed under the QR and read out at the gate, for example "BK-0042". */
export const ticketCode = (entryNo: number) => `BK-${String(entryNo).padStart(4, "0")}`;

export function ticketEmail(mail: DueMail, appUrl: string): MailMessage {
  const wallet = `${appUrl.replace(/\/+$/, "")}/dancer/tickets`;
  const when = `${formatDate(mail.starts_at)}, ${formatTime(mail.starts_at)}`;
  const where = [mail.venue, mail.city].filter(Boolean).join(", ");
  const code = ticketCode(mail.entry_no);
  const subject = `Your ticket for ${mail.event_title}`;

  const text = [
    `Hi ${mail.name},`,
    "",
    `Your spot is confirmed. Your ticket for ${mail.event_title} is ready.`,
    "",
    `Category: ${mail.category}`,
    `When: ${when} (IST)`,
    `Where: ${where}`,
    `Ticket number: ${code}`,
    "",
    "Open your ticket and show the QR code at the gate:",
    wallet,
    "",
    "Log in with this email address. If your phone has no signal at the venue, open the ticket once beforehand so it is saved on your phone.",
    "",
    "Battlekrew",
  ].join("\n");

  // Email clients ignore our stylesheet, so the colours are written inline. This is the one place
  // outside the theme tokens, and it stays plain on purpose.
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#f4f2f8;font-family:Arial,Helvetica,sans-serif;color:#1c1a24">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:24px">
<h1 style="margin:0 0 12px;font-size:22px">Your ticket is ready</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">Hi ${escapeHtml(mail.name)}, your spot at <b>${escapeHtml(mail.event_title)}</b> is confirmed.</p>
<table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px;line-height:1.6">
<tr><td style="color:#5f5b6b;padding-right:12px">Category</td><td>${escapeHtml(mail.category)}</td></tr>
<tr><td style="color:#5f5b6b;padding-right:12px">When</td><td>${escapeHtml(when)} (IST)</td></tr>
<tr><td style="color:#5f5b6b;padding-right:12px">Where</td><td>${escapeHtml(where)}</td></tr>
<tr><td style="color:#5f5b6b;padding-right:12px">Ticket number</td><td><b>${escapeHtml(code)}</b></td></tr>
</table>
<p style="margin:24px 0"><a href="${escapeHtml(wallet)}" style="display:inline-block;background:#4c1d95;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:8px">Open my ticket</a></p>
<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#5f5b6b">Log in with this email address and show the QR code at the gate. If the venue has weak signal, open your ticket once beforehand so it is saved on your phone.</p>
<p style="margin:16px 0 0;font-size:14px;color:#5f5b6b">Battlekrew</p>
</div></body></html>`;

  return { to: { email: mail.to_email, name: mail.name }, subject, text, html };
}
