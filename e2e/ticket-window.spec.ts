import { expect, test } from "./fixtures";
import { admin, must } from "./support/db";

// EVT-1, EVT-3: an event is created with a date AND time for when it runs and when tickets are on
// sale. The client's case: the event starts at 10:30 but tickets stay on sale until 2:00 pm. Then the
// organizer starts the event, tickets still sell, the window closes, and the organizer ends it.
const EVENT = "e2e80000-0000-4000-8000-000000000001";
const SLUG = "e2e-window-night";
const ORGANIZER = "5eed0000-0000-4000-8000-0000000000a1";

/** "YYYY-MM-DDTHH:MM" in IST, `minutes` from now: what a date-and-time field holds. */
const ist = (minutes: number) =>
  new Date(Date.now() + 5.5 * 3600_000 + minutes * 60_000).toISOString().slice(0, 16);
/** The same moment as an ISO string, for the database. */
const utc = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

const removeEvent = async () => {
  const { error } = await admin().from("events").delete().eq("id", EVENT);
  if (error) throw new Error(error.message);
};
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
const status = async () => {
  const { data } = await admin().from("events").select("status").eq("id", EVENT).single();
  return data?.status;
};

test("EVT-3 event today: tickets open for 30 minutes, the organizer starts and ends the event", async ({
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
          title: "E2E Window Night",
          slug: SLUG,
          poster_url: "https://example.com/poster.jpg",
          venue: "Hall",
          venue_lat: 12.9352,
          venue_lng: 77.6245,
          city: "Bengaluru",
          starts_at: utc(60),
        })
        .select("id"),
    );
    const draft = {
      eventId: EVENT,
      title: "E2E Window Night",
      date: "",
      time: "11:00",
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
      audience: { on: true, priceRupees: 0, seats: 50 },
      judgeEmails: [],
      upiId: "stagenight@okhdfcbank",
      bank: {
        accountName: "Stage Night Collective",
        accountNumber: "50200012345678",
        ifsc: "HDFC0001234",
        bankName: "HDFC Bank, Koramangala",
      },
      step: 1,
    };

    // 1. Create it: the first step asks for the event window and the ticket window, each with a time.
    const organizer = await as("organizer");
    await organizer.addInitScript((value) => {
      window.localStorage.setItem("bk-event-draft", value);
    }, JSON.stringify(draft));
    await organizer.goto("/organizer/events/new");
    await expect(organizer.getByLabel("Event starts")).toBeVisible();
    await expect(organizer.getByLabel("Event ends")).toBeVisible();
    await expect(organizer.getByLabel("Tickets open")).toBeVisible();
    await expect(organizer.getByLabel("Tickets close")).toBeVisible();

    // Nothing filled in: each time says what to do.
    await organizer.getByRole("button", { name: "Next", exact: true }).click();
    await expect(organizer.getByText("Choose the event date.")).toBeVisible();
    await expect(organizer.getByText("Choose when the event ends.")).toBeVisible();
    await expect(organizer.getByText("Choose when tickets open.")).toBeVisible();
    await expect(organizer.getByText("Choose when tickets close.")).toBeVisible();

    // The event starts in an hour and ends in four. Tickets are on sale for 30 minutes from now,
    // and cannot close after the event ends.
    await organizer.getByLabel("Event starts").fill(ist(60));
    await organizer.getByLabel("Event ends").fill(ist(240));
    await organizer.getByLabel("Tickets open").fill(ist(-1));
    await organizer.getByLabel("Tickets close").fill(ist(300));
    await organizer.getByRole("button", { name: "Next", exact: true }).click();
    await expect(organizer.getByText("Tickets must close before the event ends.")).toBeVisible();
    await organizer.getByLabel("Tickets close").fill(ist(30));
    await organizer.screenshot({ path: testInfo.outputPath("wizard-step1.png"), fullPage: true });
    await organizer.getByRole("button", { name: "Next", exact: true }).click();
    await expect(organizer.getByText(/STEP 2/i).first()).toBeVisible();
    for (const step of ["Format", "Judges", "Publish"]) {
      await organizer.getByRole("button", { name: "Next", exact: true }).click();
      await expect(organizer.getByText(new RegExp(`STEP \\d: ${step}`, "i")).first()).toBeVisible();
    }
    await expect(organizer.getByText("Everything needed is here. You can publish.")).toBeVisible();
    await organizer.getByRole("button", { name: "Publish event" }).click();
    await expect.poll(status).toBe("published");

    // All four times were saved, and the category closes with the window.
    const saved = await must(
      admin()
        .from("events")
        .select("starts_at, ends_at, tickets_open_at, tickets_close_at")
        .eq("id", EVENT)
        .single(),
    );
    const minutesFromNow = (iso: string | null) =>
      Math.round((Date.parse(iso ?? "") - Date.now()) / 60_000);
    expect(minutesFromNow(saved.starts_at)).toBeGreaterThanOrEqual(58);
    expect(minutesFromNow(saved.ends_at)).toBeGreaterThanOrEqual(238);
    expect(minutesFromNow(saved.tickets_open_at)).toBeLessThanOrEqual(0);
    expect(minutesFromNow(saved.tickets_close_at)).toBeGreaterThanOrEqual(27);
    expect(minutesFromNow(saved.tickets_close_at)).toBeLessThanOrEqual(31);
    const cats = await must(admin().from("categories").select("closes_at").eq("event_id", EVENT));
    for (const c of cats) expect(c.closes_at).toBe(saved.tickets_close_at);

    // 2. Before the window opens, a dancer is told when. (The window is moved to the future.)
    const dancer = await as("dancer");
    await must(
      admin()
        .from("events")
        .update({ tickets_open_at: utc(120), tickets_close_at: utc(180) })
        .eq("id", EVENT)
        .select("id"),
    );
    await dancer.goto(`/dancer/register/${SLUG}`);
    await expect(dancer.getByText("Tickets are not on sale yet")).toBeVisible();
    await expect(dancer.getByText(/Tickets open on/)).toBeVisible();

    // 3. Inside the window, the dancer can register.
    await must(
      admin()
        .from("events")
        .update({ tickets_open_at: utc(-1), tickets_close_at: utc(30) })
        .eq("id", EVENT)
        .select("id"),
    );
    await dancer.goto(`/dancer/register/${SLUG}`);
    await expect(dancer.getByText("Tickets are not on sale yet")).toHaveCount(0);
    await expect(dancer.getByText("Registration is closed")).toHaveCount(0);
    // The action button depends on the account: artists see "Continue to payment", others "Get my ticket".
    await expect(
      dancer.getByRole("button", { name: /^(Get my ticket|Continue to payment)$/ }),
    ).toBeVisible();

    // 4. The organizer starts the event. It shows as running, and tickets still sell.
    await organizer.goto(`/organizer/events/${EVENT}`);
    await expect(organizer.getByRole("button", { name: "Start event" })).toBeVisible();
    await expect(organizer.getByText("Not started.")).toBeVisible();
    await organizer.screenshot({ path: testInfo.outputPath("overview-before.png") });
    await organizer.getByRole("button", { name: "Start event" }).click();
    await expect.poll(status).toBe("live");
    await expect(organizer.getByText(/The event is running/)).toBeVisible();
    await expect(organizer.getByRole("button", { name: "End event" })).toBeVisible();
    await expect(organizer.getByRole("button", { name: "Start event" })).toHaveCount(0);
    await organizer.screenshot({ path: testInfo.outputPath("overview-live.png") });

    await dancer.goto(`/dancer/register/${SLUG}`);
    await expect(dancer.getByText("Registration is closed")).toHaveCount(0);
    await expect(
      dancer.getByRole("button", { name: /^(Get my ticket|Continue to payment)$/ }),
    ).toBeVisible();

    // 5. After the closing time the same event, still running, takes no more tickets.
    await must(
      admin()
        .from("events")
        .update({ tickets_open_at: utc(-120), tickets_close_at: utc(-1) })
        .eq("id", EVENT)
        .select("id"),
    );
    await dancer.goto(`/dancer/register/${SLUG}`);
    await expect(dancer.getByText("Registration is closed")).toBeVisible();
    await expect(dancer.getByText("Ticket sales for this event have closed.")).toBeVisible();
    await dancer.screenshot({ path: testInfo.outputPath("closed.png") });

    // 6. The organizer ends the event, with one extra tap to be sure.
    await organizer.reload();
    await organizer.getByRole("button", { name: "End event" }).click();
    await expect(organizer.getByText("End the event now?")).toBeVisible();
    await organizer.getByRole("button", { name: "Keep running" }).click();
    await expect(organizer.getByRole("button", { name: "End event" })).toBeVisible();
    expect(await status()).toBe("live");
    await organizer.getByRole("button", { name: "End event" }).click();
    await organizer.getByRole("button", { name: "Yes, end event" }).click();
    await expect.poll(status).toBe("done");
    await expect(organizer.getByText("The event is finished.")).toBeVisible();
    await expect(organizer.getByRole("button", { name: "End event" })).toHaveCount(0);
  } finally {
    await removeEvent();
    await restoreOrganizer();
  }
});
