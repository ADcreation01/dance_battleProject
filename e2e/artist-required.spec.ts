import { expect, test } from "./fixtures";
import { ids, resetActivity, setDancerArtistReady } from "./support/db";
import { signedIn } from "./support/show";

// REG-1: a dancer registers only with a turned-on, filled artist profile. The register screen says
// what is missing and links to the profile; the database refuses the entry even when called directly.
test("REG-1 a dancer without a filled artist profile is sent to complete it before registering", async ({
  as,
}) => {
  await resetActivity();
  await setDancerArtistReady(false);
  try {
    const dancer = await as("dancer");
    await dancer.goto("/dancer/register/winter-clash-2026");

    // REG-1: someone who has not turned on an artist profile cannot register as an artist at all.
    // This event has no audience tickets, so there is nothing to buy either.
    await expect(dancer.getByText("Registering is for artists")).toBeVisible();
    await expect(dancer.getByRole("checkbox", { name: /1v1 Breaking/ })).toHaveCount(0);
    await expect(dancer.getByRole("button", { name: "Continue to payment" })).toHaveCount(0);
    await expect(dancer.getByRole("link", { name: "Open artist profile" })).toHaveAttribute(
      "href",
      "/artist/edit",
    );

    // An artist whose page is still empty gets the list of what is missing.
    await setDancerArtistReady("incomplete");
    await dancer.reload();
    await dancer.getByRole("checkbox", { name: /1v1 Breaking/ }).check();
    const notice = dancer
      .getByRole("alert")
      .filter({ hasText: "Complete your artist profile first" });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("Still to do:");
    await expect(dancer.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
    await expect(dancer.getByRole("link", { name: "Open artist profile" })).toHaveAttribute(
      "href",
      "/artist/edit",
    );

    // Calling the database directly gets the same answer, and leaves no entry behind.
    const db = await signedIn("dancer");
    const { error } = await db.rpc("register_entry", { p_category: ids.oneVone });
    expect(error?.message).toBe("Complete your artist profile before you register.");

    // Once the profile is turned on and filled, the same screen is open.
    await setDancerArtistReady(true);
    await dancer.reload();
    await dancer.getByRole("checkbox", { name: /1v1 Breaking/ }).check();
    await expect(dancer.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
    await expect(dancer.getByText("Complete your artist profile first")).toHaveCount(0);
  } finally {
    await setDancerArtistReady(false);
  }
});
