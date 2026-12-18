import "server-only";
import { flushTicketEmails } from "@/lib/email/flush";
import { isMailFlushKey } from "@/lib/email/flush-key";
import { mailConfigFromEnv } from "@/lib/email/send";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

// Never cached: every call sends whatever is due.
export const dynamic = "force-dynamic";

/**
 * PAY-2: sends the ticket emails that are due. Called once a minute by the Worker's own timer, and by
 * the browser tests. It needs the key made from TICKET_SECRET; anyone else gets a plain 401. It sends
 * only what the database says is due, so calling it more often never mails anything twice.
 */
export async function POST(request: Request) {
  const headers = { "cache-control": "no-store" };
  const secret = process.env.TICKET_SECRET;
  if (!secret) return Response.json({ ok: false }, { status: 503, headers });
  if (!(await isMailFlushKey(request.headers.get("x-mail-flush-key"), secret))) {
    return Response.json({ ok: false }, { status: 401, headers });
  }

  const config = mailConfigFromEnv(process.env);
  const db = createSupabaseAdmin();
  // Not set up yet: say so and leave every mail in the queue.
  if (!config || !db)
    return Response.json({ ok: false, reason: "not-set-up" }, { status: 503, headers });

  try {
    const appUrl = process.env.APP_URL ?? new URL(request.url).origin;
    const result = await flushTicketEmails(db, config, appUrl);
    return Response.json({ ok: true, ...result }, { headers });
  } catch {
    return Response.json({ ok: false, reason: "failed" }, { status: 500, headers });
  }
}
