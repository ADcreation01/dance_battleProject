import { expect, test } from "./fixtures";
import { admin } from "./support/db";

// LIVE-1: the app's Live tab lists the events running now and opens their live view.
const running = {
  id: "e2e20000-0000-4000-8000-000000000001",
  organizer_id: "5eed0000-0000-4000-8000-0000000000a1",
  title: "E2E Live Night",
  slug: "e2e-live-night",
  venue: "Test Hall",
  city: "Pune",
  starts_at: "2026-12-11T05:30:00Z",
  ends_at: "2026-12-11T15:30:00Z",
  status: "live",
};

const remove = async () => {
  const { error } = await admin().from("events").delete().eq("id", running.id);
  if (error) throw new Error(error.message);
};

test.beforeEach(async () => {
  await remove();
  const { error } = await admin().from("events").insert(running);
  if (error) throw new Error(error.message);
});
test.afterEach(remove);

test("LIVE-1 the Live tab lists a running event and opens its live view", async ({ as }) => {
  const page = await as("dancer");
  await page.goto("/dancer");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Live" }).click();
  await page.waitForURL("**/dancer/live");

  // The event list is cached for a few seconds, so reload until the new event is on it.
  const card = page.getByRole("main").getByRole("link", { name: /E2E Live Night/ });
  await expect(async () => {
    await page.reload();
    await expect(card).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 40_000 });

  await page.screenshot({ path: test.info().outputPath("live-tab.png"), animations: "disabled" });

  await card.click();
  await page.waitForURL(`**/live/${running.id}`);
  // No battle has been started, so the live view says so and links back to this event.
  await expect(page.getByRole("heading", { name: "Nothing on stage right now" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Event details" })).toHaveAttribute(
    "href",
    `/event/${running.slug}`,
  );
});
