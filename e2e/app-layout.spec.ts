import { expect, test } from "./fixtures";

// SHR-1 / AUTH-2: the app keeps its phone layout on every screen size, and a wide public page still
// offers the role switch and the account.
const wide = (width: number | undefined) => (width ?? 0) >= 768;

test("SHR-1 the app's Events tab and an event stay in the phone layout", async ({ as }) => {
  const page = await as("dancer");
  await page.goto("/dancer");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Events" })
    .click();
  await page.waitForURL("**/dancer/events");
  await expect(page.getByRole("heading", { level: 1, name: "Events" })).toBeVisible();
  const column = page.locator("main");
  expect((await column.boundingBox())!.width).toBeLessThanOrEqual(448);
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();

  await column.locator('a[href^="/dancer/events/"]').first().click();
  await page.waitForURL("**/dancer/events/*");
  await expect(page.getByRole("link", { name: "All events" })).toBeVisible();
  expect((await column.boundingBox())!.width).toBeLessThanOrEqual(448);
});

test("AUTH-2 a signed-in person can switch role and reach the account from the website", async ({
  as,
}) => {
  const page = await as("organizer");
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Open app" })).toBeVisible();
  // A phone has these inside the app, on its header and the "Me" tab.
  if (!wide(page.viewportSize()?.width)) return;
  await expect(header.getByRole("link", { name: "My account" })).toBeVisible();
  await header.getByRole("button", { name: "Switch role" }).click();
  await expect(page.getByRole("dialog", { name: "Switch role" })).toBeVisible();
});

test("AUTH-1 a visitor sees Log in on the website", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
});
