import { expect, test } from "@playwright/test";

// SHR-1, PUB-1: what a visitor sees with no login, on a phone and on a desktop.
const pages = [
  { path: "/", heading: /Find your next battle/ },
  { path: "/events", heading: /Events/ },
  { path: "/event/winter-clash-2026", heading: /Winter Clash 2026/ },
  { path: "/for-organizers", heading: /Run your whole battle/ },
  { path: "/login", heading: /Step into/ },
];

for (const { path, heading } of pages) {
  test(`SHR-1 ${path} loads without errors and fits the screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
    // Mobile first: nothing may push the page wider than the screen.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

test("SHR-1 an unknown event shows the not-found page, not a crash", async ({ page }) => {
  await page.goto("/event/no-such-event");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
