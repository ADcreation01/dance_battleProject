// Sends one email (PAY-2). In staging and production it goes through Brevo's web API, because a
// Cloudflare Worker cannot open the SMTP connection that Gmail needs. On a developer's computer and
// in the browser tests it goes to Mailpit (the local inbox), so no real account is needed there.
// The API key is never logged and never put in an error message.
import type { MailMessage } from "./ticket-email";

export type MailConfig =
  | { kind: "brevo"; apiKey: string; from: { email: string; name: string } }
  | { kind: "mailpit"; url: string; from: { email: string; name: string } };

type Env = Record<string, string | undefined>;

const SENDER_NAME = "Battlekrew";
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

/** Which sender to use, or null when mail is not set up (mails then wait in the queue). */
export function mailConfigFromEnv(env: Env): MailConfig | null {
  const email = env.MAIL_FROM?.trim();
  if (!email) return null;
  const from = { email, name: SENDER_NAME };
  const apiKey = env.BREVO_API_KEY?.trim();
  if (apiKey) return { kind: "brevo", apiKey, from };
  const url = env.MAIL_DEV_URL?.trim();
  if (url) return { kind: "mailpit", url: url.replace(/\/+$/, ""), from };
  return null;
}

type Fetch = typeof fetch;

/** Resolves when the provider accepted the mail; throws a short, safe message when it did not. */
export async function sendMail(
  config: MailConfig,
  message: MailMessage,
  doFetch: Fetch = fetch,
): Promise<void> {
  const request: { url: string; headers: Record<string, string>; body: unknown } =
    config.kind === "brevo"
      ? {
          url: BREVO_URL,
          headers: {
            "api-key": config.apiKey,
            "content-type": "application/json",
            accept: "application/json",
          },
          body: {
            sender: config.from,
            to: [message.to],
            subject: message.subject,
            htmlContent: message.html,
            textContent: message.text,
          },
        }
      : {
          url: `${config.url}/api/v1/send`,
          headers: { "content-type": "application/json" },
          body: {
            From: { Email: config.from.email, Name: config.from.name },
            To: [{ Email: message.to.email, Name: message.to.name }],
            Subject: message.subject,
            HTML: message.html,
            Text: message.text,
          },
        };

  let response: Response;
  try {
    response = await doFetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(request.body),
    });
  } catch {
    throw new Error("Could not reach the mail service.");
  }
  if (!response.ok) {
    // The provider's reply can name the account; keep only the status.
    throw new Error(`The mail service refused the mail (status ${response.status}).`);
  }
}
