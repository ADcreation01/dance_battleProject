import { expect, test } from "./fixtures";
import { setDancerArtistReady } from "./support/db";

// REG-1: with no category picked on the event page, the register form starts with none ticked,
// so nobody pays for a category they did not choose.
test("REG-1 the register page starts with no category ticked", async ({ as }) => {
  await setDancerArtistReady(true);
  try {
    const dancer = await as("dancer");
    await dancer.goto("/dancer/register/winter-clash-2026");
    await expect(dancer.getByLabel("Phone")).toBeVisible();
    const boxes = dancer.getByRole("checkbox", { name: /1v1 Breaking|Solo Stage|Crew Battle/ });
    await expect(boxes.first()).toBeVisible();
    for (const box of await boxes.all()) {
      await expect(box).not.toBeChecked();
    }
    // Asking for nothing is refused with a plain message.
    await dancer.getByLabel("Phone").fill("9876543210");
    await dancer.getByRole("checkbox", { name: /I agree/ }).check();
    await dancer.getByRole("button", { name: "Continue to payment" }).click();
    await expect(dancer.getByText("Pick at least one category.")).toBeVisible();
  } finally {
    await setDancerArtistReady(false);
  }
});

// JDG-1: a judge who was invited by email sees the event on the judge start page,
// without needing the 6-digit code.
test("JDG-1 an invited judge finds the event on the judge start page", async ({ as }) => {
  const judge = await as("judge");
  await judge.goto("/judge");
  const list = judge.getByRole("region", { name: "Your events" });
  await expect(list).toBeVisible();
  await list.getByRole("link", { name: /Winter Clash/ }).click();
  await expect(judge).toHaveURL(/\/judge\/5eed0000-0000-4000-8000-0000000000e1/);
});
