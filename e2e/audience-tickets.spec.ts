import { expect, test } from "./fixtures";
import { admin, ids, must, resetActivity, setDancerArtistReady } from "./support/db";

// EVT-1, REG-1, PAY-2, TIX-1: audience tickets are a category with the format "audience". An
// organizer sets the price and places; a person who only watches buys one, pays, gets approved and
// holds a QR ticket. The seeded event gets one for the test and loses it afterwards.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const AUDIENCE = "e2e40000-0000-4000-8000-000000000001";
const removeAudience = async () => {
  await resetActivity();
  const { error } = await admin().from("categories").delete().eq("id", AUDIENCE);
  if (error) throw new Error(error.message);
};

test("REG-1 a person who only watches buys an audience ticket and gets a QR ticket", async ({
  as,
  clean,
}, testInfo) => {
  void clean;
  await removeAudience();
  const before = await must(
    admin().from("profiles").select("name").eq("id", ids.dancerUser).single(),
  );
  try {
    await must(
      admin()
        .from("categories")
        .insert({
          id: AUDIENCE,
          event_id: ids.event,
          name: "Audience ticket",
          format: "audience",
          entry_size: 1,
          price_paise: 20000,
          capacity: 50,
          closes_at: "2026-12-26T18:29:00Z",
          position: 9,
        })
        .select("id"),
    );

    // REG-1: a person who only watches needs no artist profile.
    await setDancerArtistReady(false);
    const watcher = await as("dancer");
    // The event page is cached for a few seconds, so reload until the new ticket shows.
    await watcher.goto("/event/winter-clash-2026");
    await expect(async () => {
      await watcher.reload();
      await expect(watcher.getByRole("heading", { name: "Audience ticket" })).toBeVisible({
        timeout: 2000,
      });
    }).toPass({ timeout: 40_000 });
    await expect(watcher.getByText("For people who come to watch")).toBeVisible();

    // A person who is not an artist starts on the audience ticket, and the button says what it does:
    // the audience ticket is bought, every competing category is registered for.
    const joinForm = watcher.locator("form#register");
    // The bottom bar (the link's parent) shows the chosen pass, its price and the way in.
    const bar = watcher
      .locator('a[href*="/dancer/register/winter-clash-2026?category="]')
      .locator("xpath=..");
    await expect(joinForm.getByRole("button", { name: "Buy ticket" })).toBeVisible();
    await expect(joinForm.getByRole("radio", { name: /Audience ticket/ })).toBeChecked();
    await expect(bar).toContainText("Buy ticket");
    await expect(bar).toContainText("₹200");
    // Tapping a pass card picks it: the form, the button and the bottom bar all follow.
    await expect(async () => {
      await watcher.getByRole("button", { name: "Select 1v1 Breaking" }).click();
      await expect(joinForm.getByRole("button", { name: "Register now" })).toBeVisible({
        timeout: 1000,
      });
    }).toPass({ timeout: 15_000 });
    await expect(joinForm.getByRole("radio", { name: /1v1 Breaking/ })).toBeChecked();
    await expect(bar).toContainText("Register now");
    await expect(bar).toContainText("₹300");
    await watcher.getByRole("button", { name: "Select Audience ticket" }).click();
    await expect(joinForm.getByRole("button", { name: "Buy ticket" })).toBeVisible();
    await expect(bar).toContainText("Buy ticket");

    await watcher.goto("/dancer/register/winter-clash-2026");
    // REG-1: a person with no artist profile sees only the audience ticket: no categories to enter,
    // no dancer name, and a way to turn on the artist profile if they want to compete.
    await expect(watcher.getByText("This is an audience ticket.")).toBeVisible();
    await expect(
      watcher.getByRole("link", { name: "Turn on your artist profile" }),
    ).toHaveAttribute("href", "/artist/edit");
    await expect(watcher.getByRole("checkbox", { name: /1v1 Breaking/ })).toHaveCount(0);
    await expect(watcher.getByRole("button", { name: "Register as artist" })).toHaveCount(0);
    await expect(watcher.getByLabel("Dancer name (shown on screen)")).toHaveCount(0);
    // Nothing is made up: the form starts empty for a person who saved no city or phone.
    await expect(watcher.getByLabel("Phone")).toHaveValue("");
    await expect(watcher.getByLabel("City")).toHaveValue("");
    await watcher.getByLabel("Full name").fill("Meera Watcher");
    await watcher.getByLabel("Phone").fill("9876543210");
    await watcher.getByLabel("City").fill("Bengaluru");
    await watcher.getByRole("checkbox", { name: /I agree/ }).check();
    await watcher.screenshot({ path: testInfo.outputPath("register.png"), fullPage: true });
    await watcher.getByRole("button", { name: "Get my ticket" }).click();

    await expect(watcher.getByRole("heading", { name: "Then upload proof" })).toBeVisible();
    await expect(watcher.getByText("₹200").first()).toBeVisible();
    await watcher
      .locator("#proof")
      .setInputFiles({ name: "pay.png", mimeType: "image/png", buffer: PNG });
    await expect(watcher.getByText("Screenshot added")).toBeVisible();
    await watcher.getByLabel("UTR / UPI reference number").fill("512345678901");
    await watcher.getByRole("button", { name: "Submit for approval" }).click();
    await expect(watcher.getByRole("heading", { name: "Under review" })).toBeVisible();

    const approver = await as("approver");
    await approver.goto(`/organizer/events/${ids.event}/payments`);
    await expect(approver.getByText("5123 4567 8901")).toBeVisible();
    // REG-2: the name typed on the form is what the organizer sees, not the email prefix.
    await expect(approver.getByText("Meera Watcher").locator("visible=true").first()).toBeVisible();
    const buyer = await must(
      admin().from("profiles").select("name, city").eq("id", ids.dancerUser).single(),
    );
    expect(buyer).toEqual({ name: "Meera Watcher", city: "Bengaluru" });
    const phone = await must(
      admin().from("audience_contacts").select("phone").eq("user_id", ids.dancerUser).single(),
    );
    expect(phone).toEqual({ phone: "9876543210" });
    await approver.getByRole("button", { name: /^approve/i }).click();
    await expect(approver.getByRole("button", { name: "Done 1" })).toBeVisible();

    await watcher.goto("/dancer/tickets");
    await watcher.getByRole("link", { name: /Ticket ready/ }).click();
    await expect(watcher.getByRole("img", { name: /QR code for ticket/ })).toBeVisible();

    // An artist can choose: register in categories or buy the audience ticket.
    await setDancerArtistReady(true);
    await watcher.goto("/dancer/register/winter-clash-2026");
    await expect(watcher.getByRole("button", { name: "Register as artist" })).toBeVisible();
    await watcher.getByRole("button", { name: "Buy audience ticket" }).click();
    await expect(watcher.getByRole("button", { name: "Get my ticket" })).toBeVisible();
    await expect(watcher.getByRole("checkbox", { name: /1v1 Breaking/ })).toHaveCount(0);
    await watcher.getByRole("button", { name: "Register as artist" }).click();
    await expect(watcher.getByRole("checkbox", { name: /1v1 Breaking/ })).toBeVisible();
    await expect(watcher.getByRole("button", { name: "Continue to payment" })).toBeVisible();

    // The audience name never reaches the public list of entries.
    const publicNames = await must(
      admin().from("public_entries").select("name").eq("category_id", AUDIENCE),
    );
    expect(publicNames).toEqual([]);

    // But the seat is counted: the public page no longer says all 50 places are free.
    const visitor = await as("dancer");
    await visitor.goto("/event/winter-clash-2026");
    await expect(async () => {
      await visitor.reload();
      await expect(visitor.getByText("49 of 50 left")).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 40_000 });
  } finally {
    await removeAudience();
    // REG-2: put the seeded name back and drop the saved phone.
    await admin().from("audience_contacts").delete().eq("user_id", ids.dancerUser);
    await admin().from("profiles").update({ name: before.name }).eq("id", ids.dancerUser);
  }
});

const EVENT = "e2e50000-0000-4000-8000-000000000001";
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

test("EVT-1 the organizer sets the audience price and places, and publishing saves them", async ({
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
          title: "E2E Audience Night",
          slug: "e2e-audience-night",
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
      title: "E2E Audience Night",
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
      audience: { on: false, priceRupees: 0, seats: 100 },
      judgeEmails: [],
      upiId: "stagenight@okhdfcbank",
      bank: {
        accountName: "Stage Night Collective",
        accountNumber: "50200012345678",
        ifsc: "HDFC0001234",
        bankName: "HDFC Bank, Koramangala",
      },
      step: 2,
    };
    const page = await as("organizer");
    await page.addInitScript((value) => {
      window.localStorage.setItem("bk-event-draft", value);
    }, JSON.stringify(draft));
    await page.goto("/organizer/events/new");

    const panel = page.getByRole("region", { name: "Audience tickets" });
    // Off: nothing to fill in, nothing to check.
    await expect(panel.getByLabel("Ticket price (₹)")).toHaveCount(0);
    await panel.getByRole("checkbox", { name: /Sell audience tickets/ }).check();
    await panel.getByLabel("Audience places").fill("0");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(panel.getByRole("alert")).toContainText("Allow at least 1 audience place.");

    await panel.getByLabel("Ticket price (₹)").fill("250");
    await panel.getByLabel("Audience places").fill("120");
    await page.screenshot({ path: testInfo.outputPath("audience-panel.png"), fullPage: true });
    // Steps 2, 3 and 4 then the last step.
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(/STEP 3: Format/i).first()).toBeVisible();
    await expect(page.getByText("What dancers will read")).toBeVisible();
    await page.getByLabel("Your own explanation (optional)").fill("Bring your own music.");
    await page.getByLabel("1st place").fill("₹10,000");
    await page.getByLabel("3rd place").fill("Trophy");
    for (const step of ["Judges", "Publish"]) {
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await expect(page.getByText(new RegExp(`STEP \\d: ${step}`, "i")).first()).toBeVisible();
    }
    await expect(page.getByText("Audience ticket").first()).toBeVisible();
    await page.getByRole("button", { name: "Publish event" }).click();

    await expect
      .poll(async () => {
        const { data } = await admin().from("events").select("status").eq("id", EVENT).single();
        return data?.status;
      })
      .toBe("published");
    const rows = await must(
      admin()
        .from("categories")
        .select("name, format, entry_size, price_paise, capacity")
        .eq("event_id", EVENT)
        .eq("format", "audience"),
    );
    const judged = await must(
      admin().from("categories").select("judging").eq("event_id", EVENT).eq("format", "1v1"),
    );
    expect(judged[0]!.judging).toMatchObject({
      description: "Bring your own music.",
      prizes: ["₹10,000", "", "Trophy"],
    });
    expect(rows).toEqual([
      {
        name: "Audience ticket",
        format: "audience",
        entry_size: 1,
        price_paise: 25000,
        capacity: 120,
      },
    ]);
  } finally {
    await removeEvent();
    await restoreOrganizer();
  }
});
