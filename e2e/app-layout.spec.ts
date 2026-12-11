import { expect, test } from "./fixtures";

// SHR-1 / AUTH-2: on a wide screen the app is full width until the person asks for the phone view,
// and a wide public page still offers the role switch and the account.
const wide = (width: number | undefined) => (width ?? 0) >= 768;

test("SHR-1 the app keeps its view on Events and a role switch until the button changes it", async ({
  as,
}) => {
  const page = await as("organizer");
  const big = wide(page.viewportSize()?.width);
  const column = page.locator("main");
  const width = async () => (await column.boundingBox())!.width;
  const openEvents = async () => {
    await page.goto("/dancer");
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Events" })
      .click();
    await page.waitForURL("**/dancer/events");
  };
  const switchTo = async (role: string, url: string) => {
    await page.getByRole("button", { name: "Switch role" }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: new RegExp("^" + role) })
      .click();
    await page.waitForURL(url);
  };

  await openEvents();
  if (!big) {
    // A phone has one layout and no button.
    await expect(page.getByRole("button", { name: "Phone view" })).toBeHidden();
    return;
  }
  await expect.poll(width).toBeGreaterThan(448);
  await switchTo("Organizer", "**/organizer");
  await expect.poll(width).toBeGreaterThan(448);

  await page.getByRole("button", { name: "Phone view" }).click();
  await expect.poll(width).toBeLessThanOrEqual(448);
  await openEvents();
  await expect.poll(width).toBeLessThanOrEqual(448);
  await column.locator('a[href^="/dancer/events/"]').first().click();
  await page.waitForURL("**/dancer/events/*");
  await expect.poll(width).toBeLessThanOrEqual(448);

  await page.goto("/dancer");
  await page.getByRole("button", { name: "Full view" }).click();
  await expect.poll(width).toBeGreaterThan(448);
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
