// The Worker's once-a-minute timer (PAY-2). It asks the app's own mail route to send what is due.
// It goes through the same route as any other caller, with the key made from TICKET_SECRET, so there
// is one place that sends mail. Nothing here needs the database. No imports from the app, so the
// Worker entry file can load it directly.
import { mailFlushKey } from "./flush-key";

type Env = { TICKET_SECRET?: string; APP_URL?: string };

/** What happened: skipped (not set up), or the answer's status from the route. */
export async function runMailFlush(
  env: Env,
  send: (request: Request) => Promise<Response>,
): Promise<"skipped" | number> {
  if (!env.TICKET_SECRET || !env.APP_URL) return "skipped";
  const key = await mailFlushKey(env.TICKET_SECRET);
  const response = await send(
    new Request(`${env.APP_URL.replace(/\/+$/, "")}/api/mail/flush`, {
      method: "POST",
      headers: { "x-mail-flush-key": key },
    }),
  );
  return response.status;
}
