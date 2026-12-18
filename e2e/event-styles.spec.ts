import { expect, test } from "./fixtures";
import { admin, must } from "./support/db";

// EVT-1, EVT-2: the organizer adds dance styles (preset or typed), then categories under each style,
// including a custom category with its own name, base format and team size. Saving the draft stores
// the style on every category.
const EVENT = "e2e60000-0000-4000-8000-000000000001";
const ORGANIZER = "5eed0000-0000-4000-8000-0000000000a1";
const removeEvent = async () => {
  const { error } = await admin().from("events").delete().eq("id", EVENT);
  if (error) throw new Error(error.message);
};

test("EVT-2 the organizer adds styles, then categories under each, and the style is saved", async ({
  as,
}, testInfo) => {
  await removeEvent();
  try {
    await must(
      admin()
        .from("events")
        .insert({
          id: EVENT,
          organizer_id: ORGANIZER,
          title: "E2E Styles Jam",
          slug: "e2e-styles-jam",
          poster_url: "https://example.com/poster.jpg",
          venue: "Hall",
          venue_lat: 12.9352,
          venue_lng: 77.6245,
          city: "Bengaluru",
          starts_at: "2027-03-20T05:30:00Z",
        })
        .select("id"),
    );
    const draft = {
      eventId: EVENT,
      title: "E2E Styles Jam",
      date: "2027-03-20",
      time: "11:00",
      endsAt: "2027-03-20T20:00",
      salesOpenAt: "2027-03-01T09:00",
      salesCloseAt: "2027-03-20T14:00",
      venue: "Hall",
      venueLat: 12.9352,
      venueLng: 77.6245,
      city: "Bengaluru",
      about: "",
      poster: "poster.jpg",
      categories: [],
      audience: { on: false, priceRupees: 0, seats: 100 },
      judgeEmails: [],
      upiId: "stagenight@okhdfcbank",
      step: 2,
    };
    const page = await as("organizer");
    await page.addInitScript((value) => {
      window.localStorage.setItem("bk-event-draft", value);
    }, JSON.stringify(draft));
    await page.goto("/organizer/events/new");

    // No styles yet: the step says where to start, and Next asks for a category.
    await expect(page.getByText(/Start with a dance style/)).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Add at least one category.")).toBeVisible();

    // A preset style, then its first category straight away.
    await page.getByRole("button", { name: "Add a dance style" }).click();
    await page.getByRole("button", { name: "Breaking", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Add to Breaking" })).toBeVisible();
    await page.getByRole("button", { name: "1v1", exact: true }).click();
    await expect(page.getByLabel("Category name").first()).toHaveValue("Breaking 1v1");

    // A custom category under the same style: its own name, a base format and a team size.
    await page.getByRole("button", { name: "Add a Breaking category" }).click();
    await page.getByRole("button", { name: "Custom", exact: true }).click();
    await page.getByLabel("Category name").last().fill("Under 16 showdown");
    await page
      .getByRole("group", { name: "Base format" })
      .getByRole("button", { name: "2v2" })
      .click();
    await page.getByLabel("Dancers in one entry").fill("4");
    await page.getByRole("button", { name: "Add category" }).click();
    await expect(page.getByRole("region", { name: "Breaking" })).toContainText(
      "2v2 · Pairs in a bracket",
    );

    // A style the organizer types, then a solo stage under it.
    await page.getByRole("button", { name: "Add a dance style" }).click();
    await page.getByLabel("Or type your own style").fill("Tutting");
    await page.getByRole("button", { name: "Add this style" }).click();
    await page.getByRole("button", { name: "Solo stage", exact: true }).click();
    await expect(page.getByRole("region", { name: "Tutting" })).toContainText("Solo stage");
    // A style cannot be added twice.
    await page.getByRole("button", { name: "Add a dance style" }).click();
    await page.getByLabel("Or type your own style").fill("tutting");
    await page.getByRole("button", { name: "Add this style" }).click();
    await expect(page.getByText("Tutting is already on this event.")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.screenshot({ path: testInfo.outputPath("styles-step.png"), fullPage: true });

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(/STEP 3: Format/i).first()).toBeVisible();

    const rows = await must(
      admin()
        .from("categories")
        .select("name, style, format, entry_size")
        .eq("event_id", EVENT)
        .order("position"),
    );
    expect(rows).toEqual([
      { name: "Breaking 1v1", style: "Breaking", format: "1v1", entry_size: 1 },
      { name: "Under 16 showdown", style: "Breaking", format: "2v2", entry_size: 4 },
      { name: "Tutting Solo stage", style: "Tutting", format: "solo_stage", entry_size: 1 },
    ]);
  } finally {
    await removeEvent();
  }
});
