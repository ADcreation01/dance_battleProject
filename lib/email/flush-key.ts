// The key that lets the Worker's own once-a-minute timer (and the browser tests) ask the app to send
// the queued ticket emails. It is made from TICKET_SECRET, so there is no extra secret to set up and
// it cannot be guessed from outside. Never log it. Web Crypto, so it runs on Cloudflare Workers.

const encoder = new TextEncoder();

const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** hex(HMAC-SHA256(secret, "battlekrew:mail-flush")): 64 characters. */
export async function mailFlushKey(secret: string): Promise<string> {
  if (secret.length < 32) throw new Error("TICKET_SECRET must be at least 32 characters.");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode("battlekrew:mail-flush")));
}

/** True only for the right key. Compares every character so the answer takes the same time. */
export async function isMailFlushKey(given: string | null, secret: string): Promise<boolean> {
  if (!given) return false;
  const wanted = await mailFlushKey(secret);
  if (given.length !== wanted.length) return false;
  let difference = 0;
  for (let i = 0; i < wanted.length; i++) difference |= given.charCodeAt(i) ^ wanted.charCodeAt(i);
  return difference === 0;
}
