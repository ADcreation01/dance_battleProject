import { describe, expect, it } from "vitest";
import { mailFlushKey } from "./flush-key";
import { runMailFlush } from "./scheduled";

const secret = "test-secret-test-secret-test-secret-0123";

describe("PAY-2 the once-a-minute mail timer", () => {
  it("posts to the mail route with the key", async () => {
    const seen: Request[] = [];
    const status = await runMailFlush(
      { TICKET_SECRET: secret, APP_URL: "https://app.example.com/" },
      async (request) => {
        seen.push(request);
        return new Response("{}", { status: 200 });
      },
    );
    expect(status).toBe(200);
    expect(seen).toHaveLength(1);
    expect(seen[0]!.method).toBe("POST");
    expect(seen[0]!.url).toBe("https://app.example.com/api/mail/flush");
    expect(seen[0]!.headers.get("x-mail-flush-key")).toBe(await mailFlushKey(secret));
  });

  it("reports what the route answered, so a failure shows in the Worker logs", async () => {
    const status = await runMailFlush(
      { TICKET_SECRET: secret, APP_URL: "https://a.example" },
      async () => new Response("", { status: 503 }),
    );
    expect(status).toBe(503);
  });

  it("does nothing when the Worker has no secret or no address", async () => {
    const never = async () => {
      throw new Error("must not call");
    };
    expect(await runMailFlush({ APP_URL: "https://a.example" }, never)).toBe("skipped");
    expect(await runMailFlush({ TICKET_SECRET: secret }, never)).toBe("skipped");
  });
});
