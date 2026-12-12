import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { admin, ids, must } from "./support/db";

// ORG-1 and PUB-4: both forms save a real row that the super admin sees on /admin.
const PHONE = "9000000001";

const clearApplication = async () => {
  const { error } = await admin().from("organizers").delete().eq("owner_id", ids.dancerUser);
  if (error) throw new Error(error.message);
};
const clearLeads = async () => {
  const { error } = await admin().from("leads").delete().eq("phone", PHONE);
  if (error) throw new Error(error.message);
};

async function fillApplication(page: Page) {
  await page.getByLabel("Organizer or collective name").fill("E2E Collective");
  await page.getByLabel("City").fill("Delhi");
  await page.getByLabel("Phone").fill("98450 12399");
  await page.getByLabel("Instagram or website").fill("@e2ecollective");
  await page.getByLabel("UPI ID for payments").fill("e2e@oksbi");
}

test("ORG-1 apply once, see the status, and the super admin gets it", async ({ as }, testInfo) => {
  await clearApplication();
  try {
    const first = await as("dancer");
    // A second tab with the form already open, as if sent twice.
    const second = await first.context().newPage();
    await first.goto("/dancer/become-organizer");
    await second.goto("/dancer/become-organizer");
    await fillApplication(first);
    await fillApplication(second);

    await first.getByRole("button", { name: "Send application" }).click();
    await expect(first.getByText("Application sent")).toBeVisible();
    await expect(first.getByText(/Preview only/)).toHaveCount(0);
    const row = await must(
      admin()
        .from("organizers")
        .select("name, city, phone, social, upi_id, status")
        .eq("owner_id", ids.dancerUser)
        .single(),
    );
    expect(row).toEqual({
      name: "E2E Collective",
      city: "Delhi",
      phone: "9845012399",
      social: "@e2ecollective",
      upi_id: "e2e@oksbi",
      status: "pending",
    });

    await second.getByRole("button", { name: "Send application" }).click();
    await expect(second.getByText("Waiting for review")).toBeVisible();
    await second.screenshot({ path: testInfo.outputPath("pending.png"), fullPage: true });

    const boss = await as("admin");
    await boss.goto("/admin");
    const card = boss.getByRole("listitem").filter({ hasText: "E2E Collective" });
    // ADM-1: phone and UPI ID stay hidden until the application is approved.
    await card.getByRole("button", { name: "View details of E2E Collective" }).click();
    await expect(boss.getByText("Delhi")).toBeVisible();
    await expect(boss.getByText("@e2ecollective")).toBeVisible();
    await expect(boss.getByText("Shown after you approve this application.")).toHaveCount(2);
    await expect(boss.getByText("9845012399")).toHaveCount(0);
    await expect(boss.getByText("e2e@oksbi")).toHaveCount(0);
    await boss.getByRole("button", { name: "Back to organizers" }).click();
    await card.getByRole("button", { name: "Reject" }).click();
    await card.getByLabel("Reason (the applicant sees it)").fill("Add a working link");
    await card.getByRole("button", { name: "Reject" }).click();
    await expect(card.getByText("Reason: Add a working link")).toBeVisible();

    await first.reload();
    await expect(first.getByText("Not approved")).toBeVisible();
    await expect(first.getByText("Reason: Add a working link")).toBeVisible();
    await expect(first.getByRole("button", { name: "Send application" })).toHaveCount(0);
  } finally {
    await clearApplication();
  }
});

test("PUB-4 a visitor sends Talk to us and the super admin gets it", async ({
  as,
  page,
}, testInfo) => {
  await clearLeads();
  try {
    await page.goto("/for-organizers");
    const send = async () => {
      await page.getByLabel("Your name").fill("E2E Visitor");
      await page.getByLabel("Phone or WhatsApp").fill(PHONE);
      await page.getByLabel("City").fill("Kochi");
      await page.getByLabel("Event type").selectOption("Battle");
      await page.getByRole("button", { name: "Send", exact: true }).click();
    };
    for (let n = 0; n < 3; n++) {
      await send();
      await expect(page.getByText("We have your request. We will call you soon.")).toBeVisible();
      await expect(page.getByText(/Preview only/)).toHaveCount(0);
      await page.getByRole("button", { name: "Fill it in again" }).click();
    }
    await send();
    // The fourth in an hour is refused, and the form keeps what was typed.
    await expect(
      page.getByRole("alert").filter({ hasText: "We already have your request" }),
    ).toBeVisible();
    await expect(page.getByLabel("Your name")).toHaveValue("E2E Visitor");
    await page.screenshot({ path: testInfo.outputPath("limit.png"), fullPage: true });

    const rows = await must(admin().from("leads").select("status").eq("phone", PHONE));
    expect(rows).toEqual([{ status: "new" }, { status: "new" }, { status: "new" }]);

    const boss = await as("admin");
    await boss.goto("/admin");
    await boss.getByRole("button", { name: /^Leads/ }).click();
    await expect(boss.getByText("E2E Visitor").first()).toBeVisible();
    // ADM-5: the detail view has the phone and everything the visitor sent.
    await boss.getByRole("button", { name: "View details of E2E Visitor" }).first().click();
    await expect(boss.getByText("Kochi", { exact: true })).toBeVisible();
    await expect(boss.getByText("Battle", { exact: true })).toBeVisible();
    await expect(boss.getByRole("link", { name: PHONE })).toBeVisible();
  } finally {
    await clearLeads();
  }
});

test("ADM-1 an approved organizer's phone and UPI ID show on the detail page", async ({ as }) => {
  const boss = await as("admin");
  await boss.goto("/admin");
  await boss.getByRole("button", { name: "View details of Stage Night Collective" }).click();
  await expect(boss.getByRole("link", { name: "9845012345" })).toBeVisible();
  await expect(boss.getByText("stagenight@okhdfcbank")).toBeVisible();
  await expect(boss.getByText("Shown after you approve this application.")).toHaveCount(0);
});

test("ADM-1 the super admin has only the admin view", async ({ as }) => {
  const boss = await as("admin");
  await boss.goto("/dancer");
  await expect(boss).toHaveURL(/\/admin$/);
  await expect(boss.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await boss.getByRole("button", { name: "Switch role" }).click();
  await expect(boss.getByRole("link", { name: /Audience|Organizer|Judge/ })).toHaveCount(0);
});
