import { expect, test } from "./fixtures";
import { admin, must, resetActivity, setDancerArtistReady } from "./support/db";

// EVT-1, PAY-1: the organizer takes payment by UPI, bank transfer or both, and the dancer's pay
// screen shows whichever is set. The seeded organizer has both; these tests change that and put it back.
const SEEDED = {
  upi_id: "stagenight@okhdfcbank",
  bank: {
    account_name: "Stage Night Collective",
    account_number: "50200012345678",
    ifsc: "HDFC0001234",
    bank: "HDFC Bank, Koramangala",
  },
};
const ORGANIZER = "5eed0000-0000-4000-8000-0000000000a1";
const restoreOrganizer = async () => {
  await must(admin().from("organizers").update(SEEDED).eq("id", ORGANIZER).select("id"));
};

test("PAY-1 the pay screen offers UPI and bank when both are set, and only the bank when there is no UPI ID", async ({
  as,
}, testInfo) => {
  await resetActivity();
  await setDancerArtistReady(true);
  try {
    const dancer = await as("dancer");
    await dancer.goto("/dancer/register/winter-clash-2026");
    await dancer.getByRole("checkbox", { name: /1v1 Breaking/ }).check();
    await dancer.getByLabel("Dancer name (shown on screen)").fill("Raze");
    await dancer.getByLabel("Full name").fill("Rahul Raze");
    await dancer.getByLabel("Phone").fill("9876543210");
    await dancer.getByLabel("City").fill("Bengaluru");
    await dancer.getByRole("checkbox", { name: /I agree/ }).check();
    await dancer.getByRole("button", { name: "Continue to payment" }).click();
    await expect(dancer.getByRole("heading", { name: "Then upload proof" })).toBeVisible();

    // Both: two tabs, UPI first.
    await expect(dancer.getByRole("tab", { name: "UPI" })).toBeVisible();
    await dancer.getByRole("tab", { name: "Bank transfer" }).click();
    await expect(dancer.getByText("50200012345678")).toBeVisible();
    await expect(dancer.getByText("HDFC0001234")).toBeVisible();

    // Bank only: no tabs, the bank details and the amount are shown straight away.
    await must(
      admin().from("organizers").update({ upi_id: null }).eq("id", ORGANIZER).select("id"),
    );
    await dancer.reload();
    await expect(dancer.getByRole("heading", { name: "Then upload proof" })).toBeVisible();
    await expect(dancer.getByRole("tab")).toHaveCount(0);
    await expect(dancer.getByText("50200012345678")).toBeVisible();
    await expect(dancer.getByText("Amount to send")).toBeVisible();
    await expect(dancer.getByText("UPI ID", { exact: true })).toHaveCount(0);
    await dancer.screenshot({ path: testInfo.outputPath("bank-only.png"), fullPage: true });
  } finally {
    await restoreOrganizer();
    await resetActivity();
  }
});

const EVENT = "e2e30000-0000-4000-8000-000000000001";
const removeEvent = async () => {
  const { error } = await admin().from("events").delete().eq("id", EVENT);
  if (error) throw new Error(error.message);
};

test("EVT-1 the payment panel checks the bank account, and an event publishes with a bank account and no UPI ID", async ({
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
          title: "E2E Pay Night",
          slug: "e2e-pay-night",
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
      title: "E2E Pay Night",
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
      upiId: "",
      bank: {
        accountName: "Stage Night Collective",
        accountNumber: "",
        ifsc: "hdfc12",
        bankName: "",
      },
      step: 5,
    };
    const page = await as("organizer");
    await page.addInitScript((value) => {
      window.localStorage.setItem("bk-event-draft", value);
    }, JSON.stringify(draft));
    await page.goto("/organizer/events/new");

    const panel = page.getByRole("region", { name: "Payment details" });
    await expect(panel.getByText("Enter the account number: 9 to 18 digits.")).toBeVisible();
    await expect(panel.getByText("Enter a valid IFSC code, like HDFC0001234.")).toBeVisible();
    await expect(panel.getByText("₹300")).toBeVisible();
    await expect(page.getByRole("button", { name: "Publish event" })).toBeDisabled();

    await panel.getByLabel("Account number").fill("5020 0012 3456 78");
    await panel.getByLabel("IFSC code").fill("hdfc0001234");
    await expect(panel.getByRole("alert")).toHaveCount(0);
    await expect(page.getByText("Everything needed is here. You can publish.")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("panel.png"), fullPage: true });

    await page.getByRole("button", { name: "Publish event" }).click();
    await expect
      .poll(async () => {
        const { data } = await admin().from("events").select("status").eq("id", EVENT).single();
        return data?.status;
      })
      .toBe("published");
    const organizer = await must(
      admin().from("organizers").select("upi_id, bank").eq("id", ORGANIZER).single(),
    );
    expect(organizer.upi_id).toBeNull();
    expect(organizer.bank).toEqual({
      account_name: "Stage Night Collective",
      account_number: "50200012345678",
      ifsc: "HDFC0001234",
    });
  } finally {
    await removeEvent();
    await restoreOrganizer();
  }
});
