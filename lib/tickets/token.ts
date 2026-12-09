// TIX-1: the QR token. It is made on the server from a secret and the ticket id, so the wallet
// can show the same QR again without the database ever holding the token: the database keeps only
// `sha256(token)`, and the gate hashes what it scans. Web Crypto, so it runs on Cloudflare Workers.
// Never log a token.

const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** base64url(HMAC-SHA256(secret, ticketId)): 43 characters. */
export async function deriveTicketToken(secret: string, ticketId: string): Promise<string> {
  if (secret.length < 32) throw new Error("TICKET_SECRET must be at least 32 characters.");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(ticketId))));
}

/** The 64-character hex hash the database stores and the gate looks up. */
export async function hashTicketToken(token: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

/** What the QR holds: a link, so a phone camera opens the app. */
export const ticketLink = (appUrl: string, token: string) =>
  `${appUrl.replace(/\/+$/, "")}/t/${token}`;

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** The token inside a scanned QR (a ticket link) or a pasted token; null if it is neither. */
export function tokenFromScan(input: string): string | null {
  const last = input.trim().split(/[/?#]/).filter(Boolean).pop() ?? "";
  return TOKEN.test(last) ? last : null;
}
