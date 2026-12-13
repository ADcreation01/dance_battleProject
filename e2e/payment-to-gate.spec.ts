import { expect, test } from "./fixtures";
import { ids, setDancerArtistReady } from "./support/db";

// REG-1, PAY-1, PAY-2, TIX-1, TIX-2: a dancer registers and pays, an approver approves, the dancer
// gets a ticket and the gate checks it in. Every step is done through the screens.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

test("PAY-2 register, pay, approve, get a ticket, check in at the gate", async ({ as, clean }) => {
  void clean;
  // REG-1: the dancer has a turned-on, filled artist profile, so the form is open.
  await setDancerArtistReady(true);

  // REG-1: one screen for the entry.
  const dancer = await as("dancer");
  await dancer.goto("/dancer/register/winter-clash-2026");
  await dancer.getByRole("checkbox", { name: /1v1 Breaking/ }).check();
  await dancer.getByLabel("Dancer name (shown on screen)").fill("Raze");
  await dancer.getByLabel("Full name").fill("Rahul Raze");
  await dancer.getByLabel("Phone").fill("9876543210");
  await dancer.getByLabel("City").fill("Bengaluru");
  await dancer.getByRole("checkbox", { name: /I agree/ }).check();
  await dancer.getByRole("button", { name: "Continue to payment" }).click();

  // PAY-1: screenshot and a 12-digit UTR.
  await expect(dancer.getByRole("heading", { name: "Then upload proof" })).toBeVisible();
  await dancer
    .locator("#proof")
    .setInputFiles({ name: "pay.png", mimeType: "image/png", buffer: PNG });
  await expect(dancer.getByText("Screenshot added")).toBeVisible();
  await dancer.getByLabel("UTR / UPI reference number").fill("412345678901");
  await dancer.getByRole("button", { name: "Submit for approval" }).click();
  await expect(dancer.getByRole("heading", { name: "Under review" })).toBeVisible();

  // PAY-2: the approver sees it in the queue and approves it.
  const approver = await as("approver");
  await approver.goto(`/organizer/events/${ids.event}/payments`);
  await expect(approver.getByText("4123 4567 8901")).toBeVisible();
  await approver.getByRole("button", { name: /^approve/i }).click();
  await expect(approver.getByRole("button", { name: "Done 1" })).toBeVisible();

  // TIX-1: the ticket shows in the dancer's wallet.
  await dancer.goto("/dancer/tickets");
  await dancer.getByRole("link", { name: /Ticket ready/ }).click();
  await expect(dancer.getByRole("img", { name: /QR code for ticket/ })).toBeVisible();

  // TIX-2: the gate finds the ticket by name and checks it in; the second time says already in.
  const gate = await as("gate");
  await gate.goto(`/gate/${ids.event}`);
  await gate.getByLabel("Ticket code or name").fill("Raze");
  await gate.getByRole("button", { name: "Check", exact: true }).click();
  await expect(gate.getByRole("heading", { name: "Valid", exact: true })).toBeVisible();
  await expect(gate.getByText("Raze").first()).toBeVisible();
  await gate.getByLabel("Ticket code or name").fill("Raze");
  await gate.getByRole("button", { name: "Check", exact: true }).click();
  await expect(gate.getByRole("heading", { name: "Already checked in" })).toBeVisible();
});
