import { expect, test } from "./fixtures";
import { admin, ids, must, setDancerArtistReady } from "./support/db";

// REG-1, PAY-1, PAY-2, TIX-1: an artist enters several categories of one event in one go, pays once
// and gets one ticket that covers all of them. The register form starts from what the artist saved.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

test("REG-1 an artist enters two categories, pays once and gets one ticket", async ({
  as,
  clean,
}) => {
  void clean;
  await setDancerArtistReady(true);
  // The private phone number the artist saved on their artist page.
  await must(
    admin()
      .from("artist_contacts")
      .upsert({ user_id: ids.dancerUser, phone: "9845012399" })
      .select("user_id"),
  );
  try {
    const dancer = await as("dancer");
    await dancer.goto("/dancer/register/winter-clash-2026");

    // The form starts from the saved profile; what was never saved stays for the artist to type.
    await expect(dancer.getByLabel("Phone")).toHaveValue("9845012399");
    await expect(dancer.getByLabel("City")).toHaveValue("Pune");

    // A crew category stands alone: picking it clears the solo ones, and the other way round.
    const breaking = dancer.getByRole("checkbox", { name: /1v1 Breaking/ });
    const stage = dancer.getByRole("checkbox", { name: /Solo Stage/ });
    const crew = dancer.getByRole("checkbox", { name: /Crew Battle/ });
    await breaking.check();
    await crew.check();
    await expect(breaking).not.toBeChecked();
    await stage.check();
    await expect(crew).not.toBeChecked();
    await breaking.check();

    // Both solo categories, one total: 300 + 500 rupees.
    await expect(
      dancer.getByText("2 categories: one payment and one ticket for all of them."),
    ).toBeVisible();
    await expect(dancer.getByText("₹800")).toBeVisible();
    await dancer.getByRole("checkbox", { name: /I agree/ }).check();
    await dancer.getByRole("button", { name: "Continue to payment" }).click();

    await expect(dancer.getByRole("heading", { name: "Then upload proof" })).toBeVisible();
    await expect(dancer.getByText("₹800").first()).toBeVisible();
    await dancer
      .locator("#proof")
      .setInputFiles({ name: "pay.png", mimeType: "image/png", buffer: PNG });
    await expect(dancer.getByText("Screenshot added")).toBeVisible();
    await dancer.getByLabel("UTR / UPI reference number").fill("612345678901");
    await dancer.getByRole("button", { name: "Submit for approval" }).click();
    await expect(dancer.getByRole("heading", { name: "Under review" })).toBeVisible();
    await expect(dancer.getByText(/1v1 Breaking \+ Solo Stage/)).toBeVisible();

    // The approver sees one payment that names both categories, and the amount matches.
    const approver = await as("approver");
    await approver.goto(`/organizer/events/${ids.event}/payments`);
    await expect(approver.getByText("6123 4567 8901")).toBeVisible();
    await expect(
      approver
        .getByText(/1v1 Breaking \+ Solo Stage/)
        .locator("visible=true")
        .first(),
    ).toBeVisible();
    await expect(approver.getByText("They paid")).toHaveCount(0);
    await expect(approver.getByText("₹800 of ₹800").first()).toBeAttached();
    await approver.getByRole("button", { name: /^approve/i }).click();
    await expect(approver.getByRole("button", { name: "Done 1" })).toBeVisible();

    // One ticket for both categories.
    await dancer.goto("/dancer/tickets");
    await expect(dancer.getByRole("link", { name: /Ticket ready/ })).toHaveCount(1);
    await dancer.getByRole("link", { name: /Ticket ready/ }).click();
    await expect(dancer.getByRole("img", { name: /QR code for ticket/ })).toBeVisible();
    await expect(dancer.getByText(/1v1 Breaking \+ Solo Stage/)).toBeVisible();
    await expect(dancer.getByRole("link", { name: /Follow my journey: Solo Stage/ })).toBeVisible();

    const entries = await must(
      admin().from("entries").select("id, status").eq("user_id", ids.dancerUser),
    );
    expect(entries).toHaveLength(2);
    expect(entries.every((e) => e.status === "approved")).toBe(true);
    const tickets = await must(
      admin()
        .from("tickets")
        .select("id")
        .in(
          "entry_id",
          entries.map((e) => e.id),
        ),
    );
    expect(tickets).toHaveLength(1);
  } finally {
    await admin().from("artist_contacts").delete().eq("user_id", ids.dancerUser);
    await setDancerArtistReady(false);
  }
});
