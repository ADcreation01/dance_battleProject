import { mailFlushKey } from "../lib/email/flush-key";
import { expect, test } from "./fixtures";
import { admin, ids, setDancerArtistReady } from "./support/db";
import { e2eTicketSecret } from "./support/env";
import { mailBody, ticketMailsTo } from "./support/mail";

// PAY-2, TIX-1 (QA finding F-10): the dancer gets an email when the ticket is issued. The approver has
// a 30 second undo, so the mail is queued for 45 seconds and an undone ticket is never mailed.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const DANCER_EMAIL = "dancer@battlekrew.test";

async function flush(baseURL: string, key: string | null) {
  const res = await fetch(`${baseURL}/api/mail/flush`, {
    method: "POST",
    headers: key ? { "x-mail-flush-key": key } : {},
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

async function queued() {
  const { data, error } = await admin().from("ticket_emails").select("id, sent_at, send_after");
  if (error) throw new Error(error.message);
  return data ?? [];
}

test("PAY-2 the dancer is emailed the ticket, once, and not when the approval is undone", async ({
  as,
  baseURL,
  clean,
}) => {
  void clean;
  test.setTimeout(240_000);
  await setDancerArtistReady(true);
  const before = (await ticketMailsTo(DANCER_EMAIL)).length;
  const key = await mailFlushKey(e2eTicketSecret);

  // The dancer registers and pays through the screens.
  const dancer = await as("dancer");
  await dancer.goto("/dancer/register/winter-clash-2026");
  await dancer.getByRole("checkbox", { name: /1v1 Breaking/ }).check();
  await dancer.getByLabel("Dancer name (shown on screen)").fill("Raze");
  await dancer.getByLabel("Full name").fill("Rahul Raze");
  await dancer.getByLabel("Phone").fill("9876543210");
  await dancer.getByLabel("City").fill("Bengaluru");
  await dancer.getByRole("checkbox", { name: /I agree/ }).check();
  await dancer.getByRole("button", { name: "Continue to payment" }).click();
  await expect(dancer.getByRole("heading", { name: "Then upload proof" })).toBeVisible();
  await dancer
    .locator("#proof")
    .setInputFiles({ name: "pay.png", mimeType: "image/png", buffer: PNG });
  await expect(dancer.getByText("Screenshot added")).toBeVisible();
  await dancer.getByLabel("UTR / UPI reference number").fill("412345678901");
  await dancer.getByRole("button", { name: "Submit for approval" }).click();
  await expect(dancer.getByRole("heading", { name: "Under review" })).toBeVisible();

  // The mail route is closed to anyone without the key.
  expect((await flush(baseURL!, null)).status).toBe(401);
  expect((await flush(baseURL!, "0".repeat(64))).status).toBe(401);
  // Nothing is queued before there is a ticket.
  expect(await queued()).toHaveLength(0);

  // The approver approves: one mail is queued, due about 45 seconds from now. Then undoes it.
  const approver = await as("approver");
  await approver.goto(`/organizer/events/${ids.event}/payments`);
  await approver.getByRole("button", { name: /^approve/i }).click();
  await expect(approver.getByRole("button", { name: "Done 1" })).toBeVisible();
  const first = await queued();
  expect(first).toHaveLength(1);
  expect(new Date(first[0]!.send_after).getTime()).toBeGreaterThan(Date.now() + 30_000);

  // Not due yet: the route runs and sends nothing.
  const early = await flush(baseURL!, key);
  expect(early.status).toBe(200);
  expect(early.body).toMatchObject({ ok: true, claimed: 0, sent: 0 });

  await approver.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(approver.getByRole("button", { name: "Done 1" })).toHaveCount(0);
  expect(await queued()).toHaveLength(0);

  // Approve again. Time passes (the due time is brought forward), and the mail goes out once.
  await approver.getByRole("button", { name: /^approve/i }).click();
  await expect(approver.getByRole("button", { name: "Done 1" })).toBeVisible();
  const again = await queued();
  expect(again).toHaveLength(1);
  await admin()
    .from("ticket_emails")
    .update({ send_after: new Date(Date.now() - 1000).toISOString() })
    .eq("id", again[0]!.id);

  const sent = await flush(baseURL!, key);
  expect(sent.status).toBe(200);
  expect(sent.body).toMatchObject({ ok: true, claimed: 1, sent: 1, failed: 0 });

  await expect.poll(async () => (await ticketMailsTo(DANCER_EMAIL)).length).toBe(before + 1);
  const [latest] = await ticketMailsTo(DANCER_EMAIL);
  expect(latest!.Subject).toBe("Your ticket for Winter Clash 2026");
  const body = await mailBody(latest!.ID);
  expect(body.Text).toContain("Hi Raze,");
  expect(body.Text).toContain("1v1 Breaking");
  expect(body.Text).toContain("/dancer/tickets");
  expect(body.Text).not.toMatch(/\/t\/[A-Za-z0-9_-]{43}/);
  expect((await queued())[0]!.sent_at).not.toBeNull();

  // Asking again, as the timer does every minute, never mails the same ticket twice.
  const repeat = await flush(baseURL!, key);
  expect(repeat.body).toMatchObject({ ok: true, claimed: 0, sent: 0 });
  expect((await ticketMailsTo(DANCER_EMAIL)).length).toBe(before + 1);
});
