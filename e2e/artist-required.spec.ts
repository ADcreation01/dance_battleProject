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
    await dancer.getByRole("button", { name: "1v1 Breaking" }).click();
    const notice = dancer
      .getByRole("alert")
      .filter({ hasText: "Complete your artist profile first" });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("Still to do: turn on your artist profile");
    await expect(dancer.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
    await expect(dancer.getByRole("link", { name: "Open artist profile" })).toHaveAttribute(
      "href",
      "/artist",
    );

    // Calling the database directly gets the same answer, and leaves no entry behind.
    const db = await signedIn("dancer");
    const { error } = await db.rpc("register_entry", { p_category: ids.oneVone });
    expect(error?.message).toBe("Complete your artist profile before you register.");

    // Once the profile is turned on and filled, the same screen is open.
    await setDancerArtistReady(true);
    await dancer.reload();
    await dancer.getByRole("button", { name: "1v1 Breaking" }).click();
    await expect(dancer.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
    await expect(dancer.getByText("Complete your artist profile first")).toHaveCount(0);
  } finally {
    await setDancerArtistReady(false);
  }
});
