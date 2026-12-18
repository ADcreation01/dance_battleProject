// Email login codes arrive in Mailpit, the local mailbox of the Supabase stack.
import { e2eEnv } from "./env";

type Summary = { ID: string; Created: string };

async function messagesTo(email: string): Promise<Summary[]> {
  const url = `${e2eEnv().mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=20`;
  const res = await fetch(url);
  const body = (await res.json()) as { messages?: Summary[] };
  return body.messages ?? [];
}

/** The ids already in the mailbox, so a code can be told apart from an older one. */
export async function knownMessages(email: string): Promise<Set<string>> {
  return new Set((await messagesTo(email)).map((m) => m.ID));
}

/** Waits for a new email to `email` and returns the 6-digit code in it. */
export async function waitForCode(email: string, before: Set<string>, timeoutMs = 20_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const fresh = (await messagesTo(email)).find((m) => !before.has(m.ID));
    if (fresh) {
      const res = await fetch(`${e2eEnv().mailpitUrl}/api/v1/message/${fresh.ID}`);
      const body = (await res.json()) as { HTML?: string; Text?: string };
      const code = (body.HTML || body.Text || "").match(/\b\d{6}\b/)?.[0];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`No login code arrived for ${email}. Is the local Supabase stack running?`);
}

/** The ticket emails in the mailbox for `email`, newest first. */
export async function ticketMailsTo(email: string): Promise<{ ID: string; Subject: string }[]> {
  const query = encodeURIComponent(`to:${email} subject:"Your ticket for"`);
  const res = await fetch(`${e2eEnv().mailpitUrl}/api/v1/search?query=${query}&limit=20`);
  const body = (await res.json()) as { messages?: { ID: string; Subject: string }[] };
  return body.messages ?? [];
}

export async function mailBody(id: string): Promise<{ Text: string; HTML: string }> {
  const res = await fetch(`${e2eEnv().mailpitUrl}/api/v1/message/${id}`);
  return (await res.json()) as { Text: string; HTML: string };
}
