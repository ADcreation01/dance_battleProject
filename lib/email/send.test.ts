import { describe, expect, it } from "vitest";
import { mailConfigFromEnv, sendMail } from "./send";
import type { MailMessage } from "./ticket-email";

const message: MailMessage = {
  to: { email: "dancer@example.com", name: "Raze" },
  subject: "Your ticket for Winter Clash",
  text: "plain",
  html: "<p>html</p>",
};

function fakeFetch(status: number) {
  const calls: { url: string; init: RequestInit }[] = [];
  const doFetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response("{}", { status });
  }) as unknown as typeof fetch;
  return { calls, doFetch };
}

describe("PAY-2 choosing the mail sender", () => {
  it("uses Brevo when a key is set", () => {
    expect(mailConfigFromEnv({ MAIL_FROM: "a@x.com", BREVO_API_KEY: "key" })).toMatchObject({
      kind: "brevo",
    });
  });

  it("uses the local inbox in development", () => {
    expect(
      mailConfigFromEnv({ MAIL_FROM: "a@x.com", MAIL_DEV_URL: "http://127.0.0.1:54324/" }),
    ).toEqual({
      kind: "mailpit",
      url: "http://127.0.0.1:54324",
      from: { email: "a@x.com", name: "Battlekrew" },
    });
  });

  it("is off without a sender address or without a provider, so mails wait in the queue", () => {
    expect(mailConfigFromEnv({ BREVO_API_KEY: "key" })).toBeNull();
    expect(mailConfigFromEnv({ MAIL_FROM: "a@x.com" })).toBeNull();
    expect(mailConfigFromEnv({})).toBeNull();
  });
});

describe("PAY-2 sending one mail", () => {
  it("posts the Brevo request with the key in a header, not in the body", async () => {
    const { calls, doFetch } = fakeFetch(201);
    const config = mailConfigFromEnv({ MAIL_FROM: "a@x.com", BREVO_API_KEY: "secret-key" })!;
    await sendMail(config, message, doFetch);
    expect(calls[0]!.url).toBe("https://api.brevo.com/v3/smtp/email");
    expect((calls[0]!.init.headers as Record<string, string>)["api-key"]).toBe("secret-key");
    const body = JSON.parse(calls[0]!.init.body as string);
    expect(body).toMatchObject({
      sender: { email: "a@x.com", name: "Battlekrew" },
      to: [{ email: "dancer@example.com", name: "Raze" }],
      subject: "Your ticket for Winter Clash",
      htmlContent: "<p>html</p>",
      textContent: "plain",
    });
    expect(JSON.stringify(body)).not.toContain("secret-key");
  });

  it("posts the same mail to the local inbox in development", async () => {
    const { calls, doFetch } = fakeFetch(200);
    const config = mailConfigFromEnv({
      MAIL_FROM: "a@x.com",
      MAIL_DEV_URL: "http://127.0.0.1:54324",
    })!;
    await sendMail(config, message, doFetch);
    expect(calls[0]!.url).toBe("http://127.0.0.1:54324/api/v1/send");
    expect(JSON.parse(calls[0]!.init.body as string)).toMatchObject({
      To: [{ Email: "dancer@example.com", Name: "Raze" }],
      Subject: "Your ticket for Winter Clash",
    });
  });

  it("fails with a safe message when the provider refuses, so the mail is tried again", async () => {
    const { doFetch } = fakeFetch(401);
    const config = mailConfigFromEnv({ MAIL_FROM: "a@x.com", BREVO_API_KEY: "secret-key" })!;
    const error = await sendMail(config, message, doFetch).catch((e: Error) => e);
    expect((error as Error).message).toBe("The mail service refused the mail (status 401).");
    expect((error as Error).message).not.toContain("secret-key");
  });

  it("fails with a safe message when the network is down", async () => {
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    const config = mailConfigFromEnv({ MAIL_FROM: "a@x.com", BREVO_API_KEY: "k" })!;
    await expect(sendMail(config, message, down)).rejects.toThrow(
      "Could not reach the mail service.",
    );
  });
});
