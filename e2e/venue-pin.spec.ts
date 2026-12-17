import { expect, test } from "./fixtures";
import { admin } from "./support/db";

// EVT-1: the organizer finds the venue by search, confirms the pin, and cannot go on without it.
// The map service is faked, so the test needs no internet.
const TITLE = "E2E Pin Night";

const clearDraft = async () => {
  const { error } = await admin().from("events").delete().eq("title", TITLE);
  if (error) throw new Error(error.message);
};

test("EVT-1 the venue is searched, pinned on the map and saved; the step needs the pin", async ({
  as,
}, testInfo) => {
  await clearDraft();
  try {
    const page = await as("organizer");
    await page.route("**/tile.openstreetmap.org/**", (route) => route.abort());
    await page.route("**/nominatim.openstreetmap.org/search**", (route) =>
      route.fulfill({
        json: [
          {
            lat: "12.9352",
            lon: "77.6245",
            name: "Koramangala Indoor Stadium",
            display_name: "Koramangala Indoor Stadium, Bengaluru, Karnataka, India",
            address: { city: "Bengaluru" },
          },
          {
            lat: "19.1197",
            lon: "72.8464",
            name: "Andheri Sports Complex",
            display_name: "Andheri Sports Complex, Mumbai, Maharashtra, India",
            address: { city: "Mumbai" },
          },
        ],
      }),
    );

    await page.goto("/organizer/events/new");
    await page.getByLabel("Event name").fill(TITLE);
    await page.getByLabel("Event starts").fill("2027-02-20T11:00");
    await page.getByLabel("Event ends").fill("2027-02-20T20:00");
    await page.getByLabel("Tickets open").fill("2027-02-01T09:00");
    await page.getByLabel("Tickets close").fill("2027-02-20T14:00");
    await page.getByLabel("Venue name (shown to everyone)").fill("Typed by hand");
    await page.getByLabel("City").fill("Bengaluru");

    // Typed venue and city are not enough: the pin is required.
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(
      page.getByText("Pick the venue on the map", { exact: false }).first(),
    ).toBeVisible();
    // Nothing was saved, because the step did not pass.
    const before = await admin().from("events").select("id").eq("title", TITLE);
    expect(before.data).toEqual([]);

    await page.getByLabel("Search the venue").fill("Koramangala Indoor Stadium");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("button", { name: /Koramangala Indoor Stadium/ }).click();

    await expect(page.getByLabel("Venue name (shown to everyone)")).toHaveValue(
      "Koramangala Indoor Stadium",
    );
    await expect(page.getByLabel("City")).toHaveValue("Bengaluru");
    await expect(page.getByRole("link", { name: /Check it in Google Maps/ })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=12.9352,77.6245",
    );
    await page.screenshot({ path: testInfo.outputPath("picked.png"), fullPage: true });

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect
      .poll(async () => (await admin().from("events").select("id").eq("title", TITLE)).data?.length)
      .toBe(1);

    const { data, error } = await admin()
      .from("events")
      .select("venue, venue_lat, venue_lng, status")
      .eq("title", TITLE)
      .single();
    expect(error).toBeNull();
    expect(data).toEqual({
      venue: "Koramangala Indoor Stadium",
      venue_lat: 12.9352,
      venue_lng: 77.6245,
      status: "draft",
    });
  } finally {
    await clearDraft();
  }
});

test("EVT-1 a published event links to its pin in Google Maps", async ({ page }) => {
  await page.goto("/event/winter-clash-2026");
  await expect(page.getByRole("link", { name: /Koramangala Indoor Stadium/ })).toHaveAttribute(
    "href",
    "https://www.google.com/maps/search/?api=1&query=12.9352,77.6245",
  );
});
