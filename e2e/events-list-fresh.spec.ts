import { expect, test } from "./fixtures";
import { admin } from "./support/db";

// PUB-1: an event published after the site was built shows on the home page and the Events list
// within seconds. (A prebuilt copy of these pages would stay as it was when the site was built.)
const fresh = {
  id: "e2e70000-0000-4000-8000-000000000001",
  organizer_id: "5eed0000-0000-4000-8000-0000000000a1",
  title: "E2E Fresh Night",
  slug: "e2e-fresh-night",
  venue: "Test Hall",
  venue_lat: 18.5204,
  venue_lng: 73.8567,
  city: "Pune",
  starts_at: "2027-04-10T05:30:00Z",
  ends_at: "2027-04-10T15:30:00Z",
  status: "published",
};

const remove = async () => {
  const { error } = await admin().from("events").delete().eq("id", fresh.id);
  if (error) throw new Error(error.message);
};

test.beforeEach(remove);
test.afterEach(remove);

test("PUB-1 a newly published event shows on the Events list and its own page for everyone", async ({
  page,
}) => {
  // Open the list first, so a copy of it without the event exists before the event does.
  await page.goto("/events");
  await expect(page.getByRole("link", { name: /E2E Fresh Night/ })).toHaveCount(0);

  const { error } = await admin().from("events").insert(fresh);
  if (error) throw new Error(error.message);

  const card = page.getByRole("main").getByRole("link", { name: /E2E Fresh Night/ });
  await expect(async () => {
    await page.reload();
    await expect(card).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 40_000 });

  await card.click();
  await page.waitForURL(`**/event/${fresh.slug}`);
  await expect(page.getByRole("heading", { name: "E2E Fresh Night" }).first()).toBeVisible();
});
