import { expect, test } from "./fixtures";
import { admin, must } from "./support/db";

// EVT-1, EVT-4: the organizer lists judges with their details (photo, role, achievement, about and
// social links), publishing saves them, and the event page shows them. A bad handle is caught.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const EVENT = "e2e60000-0000-4000-8000-000000000001";
const ORGANIZER = "5eed0000-0000-4000-8000-0000000000a1";
// Publishing saves the payment details on the organizer, so put the seeded ones back.
const restoreOrganizer = async () => {
  await must(
    admin()
      .from("organizers")
      .update({
        upi_id: "stagenight@okhdfcbank",
        bank: {
          account_name: "Stage Night Collective",
          account_number: "50200012345678",
          ifsc: "HDFC0001234",
          bank: "HDFC Bank, Koramangala",
        },
      })
      .eq("id", ORGANIZER)
      .select("id"),
  );
};
const removeEvent = async () => {
  const { error } = await admin().from("events").delete().eq("id", EVENT);
  if (error) throw new Error(error.message);
};

test("EVT-1 the organizer lists a judge with details and the event page shows them", async ({
  as,
  browser,
  baseURL,
}, testInfo) => {
  await removeEvent();
  try {
    await must(
      admin()
        .from("events")
        .insert({
          id: EVENT,
          organizer_id: ORGANIZER,
          title: "E2E Judge Night",
          slug: "e2e-judge-night",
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
      title: "E2E Judge Night",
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
      categories: [
        {
          id: "e2e-c1",
          name: "1v1 Breaking",
          style: "Breaking",
          format: "1v1",
          entrySize: 1,
          rounds: 2,
          judges: 3,
          method: "vote",
          criteria: [],
          priceRupees: 300,
          capacity: 8,
          ageMin: null,
          ageMax: null,
        },
      ],
      judgeEmails: [],
      upiId: "stagenight@okhdfcbank",
      bank: {
        accountName: "Stage Night Collective",
        accountNumber: "50200012345678",
        ifsc: "HDFC0001234",
        bankName: "HDFC Bank, Koramangala",
      },
      step: 4,
    };
    const page = await as("organizer");
    await page.addInitScript((value) => {
      window.localStorage.setItem("bk-event-draft", value);
    }, JSON.stringify(draft));
    await page.goto("/organizer/events/new");

    const lineup = page.getByRole("region", { name: "Judges on the event page" });
    // EVT-4: the category asks for 3 judges and none are added yet.
    const warning = page.getByRole("status").filter({ hasText: "Your categories need 3 judges" });
    await expect(warning).toContainText("(1v1 Breaking)");
    await expect(warning).toContainText("You have not added any yet. Add 3 more.");
    await expect(warning).toContainText("You can still publish");
    await lineup.getByRole("button", { name: "Add a judge" }).click();
    await expect(warning).toContainText("You have added 1. Add 2 more.");
    await lineup.getByLabel("Name").fill("Mira Kapoor");
    await lineup.getByLabel("Role").fill("Head judge");
    await lineup.getByLabel("Achievement").fill("National champion 2024");
    await lineup
      .getByLabel("About the judge")
      .fill("Twenty years of contemporary and choreography.");
    await lineup.getByLabel("Instagram").fill("https://www.instagram.com/mira.k/");
    await lineup.getByLabel("YouTube").fill("@mirakapoor");
    await lineup.getByLabel("Website").fill("mirakapoor.com");
    await lineup
      .getByLabel(/Photo of/)
      .setInputFiles({ name: "mira.png", mimeType: "image/png", buffer: PNG });
    await expect(lineup.getByText("Change photo")).toBeVisible();

    // A handle with a space cannot be a handle: Next is held back and the field says why.
    await lineup.getByLabel("Facebook").fill("mira kapoor");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(lineup.getByText("Enter the handle, like @name.")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("judge-form.png"), fullPage: true });
    await lineup.getByLabel("Facebook").fill("");

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(/STEP 5: Publish/i).first()).toBeVisible();
    // Still short by two judges on the last step, and publishing is not held back.
    await expect(
      page.getByRole("status").filter({ hasText: "You have added 1. Add 2 more." }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Publish event" }).click();
    await expect
      .poll(async () => {
        const { data } = await admin().from("events").select("status").eq("id", EVENT).single();
        return data?.status;
      })
      .toBe("published");

    const saved = await must(
      admin()
        .from("event_judges")
        .select("name, role_title, achievement, about, image_url, socials")
        .eq("event_id", EVENT),
    );
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      name: "Mira Kapoor",
      role_title: "Head judge",
      achievement: "National champion 2024",
      socials: { instagram: "mira.k", youtube: "mirakapoor", website: "https://mirakapoor.com" },
    });
    expect(saved[0]!.image_url).toMatch(/^https?:\/\/.+\/judge-.+\.jpg\?v=\d+$/);

    // A visitor with no login sees the judge on the event page. The page is cached for a few
    // seconds, so reload until it shows.
    const visitor = await (await browser.newContext({ baseURL })).newPage();
    await visitor.goto("/event/e2e-judge-night");
    await expect(async () => {
      await visitor.reload();
      await expect(visitor.getByRole("heading", { name: "Mira Kapoor" })).toBeVisible({
        timeout: 2000,
      });
    }).toPass({ timeout: 40_000 });
    await expect(visitor.getByText("Head judge", { exact: true }).first()).toBeVisible();
    await expect(visitor.getByText("National champion 2024")).toBeVisible();
    await expect(visitor.getByText("Twenty years of contemporary")).toBeVisible();
    await expect(visitor.getByRole("link", { name: "Mira Kapoor on Instagram" })).toHaveAttribute(
      "href",
      "https://www.instagram.com/mira.k",
    );
    await expect(visitor.getByRole("link", { name: "Mira Kapoor on YouTube" })).toHaveAttribute(
      "href",
      "https://www.youtube.com/@mirakapoor",
    );
    await visitor.screenshot({ path: testInfo.outputPath("judge-card.png"), fullPage: true });
    await visitor.context().close();
  } finally {
    await removeEvent();
    await restoreOrganizer();
  }
});

test("EVT-4 the judge warning goes away when enough judges are added", async ({ as }) => {
  const draft = {
    title: "E2E Warning Night",
    date: "2027-03-20",
    time: "11:00",
    endsAt: "2027-03-20T20:00",
    salesOpenAt: "2027-03-01T09:00",
    salesCloseAt: "2027-03-20T14:00",
    venue: "Hall",
    venueLat: 12.9352,
    venueLng: 77.6245,
    city: "Bengaluru",
    poster: "poster.jpg",
    categories: [
      {
        id: "e2e-c1",
        name: "Solo Stage",
        style: "Popping",
        format: "solo_stage",
        entrySize: 1,
        rounds: 1,
        judges: 3,
        method: "score",
        criteria: ["Technique"],
        priceRupees: 300,
        capacity: 8,
        ageMin: null,
        ageMax: null,
      },
    ],
    judgeEmails: ["one@example.com", "two@example.com"],
    step: 4,
  };
  const page = await as("organizer");
  await page.addInitScript((value) => {
    window.localStorage.setItem("bk-event-draft", value);
  }, JSON.stringify(draft));
  await page.goto("/organizer/events/new");

  const warning = page.getByRole("status").filter({ hasText: "Your categories need 3 judges" });
  await expect(warning).toContainText("(Solo Stage)");
  await expect(warning).toContainText("You have added 2. Add 1 more.");

  await page.getByLabel("Judge email").fill("three@example.com");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    page.getByRole("list", { name: "Invited judges" }).getByRole("listitem"),
  ).toHaveCount(3);
  await expect(warning).toHaveCount(0);
});
