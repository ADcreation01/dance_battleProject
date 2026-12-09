import { expect, test } from "./fixtures";
import { admin, ids, must } from "./support/db";

// PRO-3: a dancer turns on an artist profile, fills it in with a banner and a photo, and the public
// page shows it. A handle that is taken is refused with a message that says what to do.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const picture = { name: "pic.png", mimeType: "image/png", buffer: PNG };

/** Puts the seeded dancer back as it was: other tests read the name on the ticket. */
async function resetArtist(name: string) {
  const db = admin();
  await db.from("user_roles").delete().eq("user_id", ids.dancerUser).eq("role", "artist");
  await must(
    db
      .from("profiles")
      .update({
        name,
        handle: null,
        city: null,
        bio: null,
        styles: [],
        socials: {},
        avatar_url: null,
        banner_url: null,
      })
      .eq("id", ids.dancerUser)
      .select("id"),
  );
  await db.from("profiles").update({ handle: null }).eq("handle", "e2e-taken");
}

test("PRO-3 turn on an artist profile, fill it in and see it on the public page", async ({
  as,
  page,
}) => {
  const { name } = await must(
    admin().from("profiles").select("name").eq("id", ids.dancerUser).single(),
  );
  await resetArtist(name);
  await must(
    admin()
      .from("profiles")
      .update({ handle: "e2e-taken" })
      .eq("id", ids.organizerUser)
      .select("id"),
  );
  try {
    const artist = await as("dancer");
    await artist.goto("/artist");
    await artist.getByRole("button", { name: "Turn on my artist profile" }).click();
    await expect(artist.getByLabel("Name to show")).toBeVisible();
    await expect(artist.getByText(/Not verified yet/)).toBeVisible();

    // A wrong handle is refused before anything is sent.
    await artist.getByLabel("Name to show").fill("E2E Artist");
    await artist.getByLabel("Handle (your page address)").fill("a b");
    await artist.getByRole("button", { name: "Save profile" }).click();
    await expect(artist.getByText("Use 3 to 30 letters, numbers, - or _.")).toBeVisible();

    // A handle somebody else has is refused by the database, with a next step.
    await artist.getByLabel("Handle (your page address)").fill("e2e-taken");
    await artist.getByRole("button", { name: "Save profile" }).click();
    await expect(artist.getByText("That handle is taken. Try another one.")).toBeVisible();

    await artist.getByLabel("Handle (your page address)").fill("e2e-artist");
    await artist.getByLabel("City").fill("Pune");
    await artist.getByLabel("Bio").fill("Popping judge from Pune.");
    await artist.getByLabel("New style").fill("Popping");
    await artist.getByRole("button", { name: "Add", exact: true }).click();
    await artist.getByLabel("Video link").fill("https://example.com/not-a-video");
    await artist.getByRole("button", { name: "Add video" }).click();
    await expect(artist.getByText("Paste a YouTube, Instagram or Vimeo link.")).toBeVisible();
    await artist.getByLabel("Video link").fill("https://www.youtube.com/watch?v=e2e123");
    await artist.getByRole("button", { name: "Add video" }).click();
    await artist.getByLabel("Instagram").fill("@e2eartist");
    await artist.locator("#picture-banner").setInputFiles(picture);
    await artist.locator("#picture-photo").setInputFiles(picture);
    await artist.getByRole("button", { name: "Save profile" }).click();
    await expect(artist.getByText("Profile saved")).toBeVisible();

    // The public page shows what was saved, with pictures from our own storage.
    await page.goto("/profile/e2e-artist");
    await expect(page.getByRole("heading", { name: "E2E Artist" })).toBeVisible();
    await expect(page.getByText("Popping judge from Pune.")).toBeVisible();
    await expect(page.getByText("Popping", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /youtube\.com/ })).toHaveAttribute(
      "href",
      "https://www.youtube.com/watch?v=e2e123",
    );
    await expect(page.getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "href",
      "https://www.instagram.com/e2eartist",
    );
    const sources = await page
      .locator("img")
      .evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).src));
    expect(sources.some((s) => s.includes("/storage/v1/object/public/banners/"))).toBe(true);
    expect(sources.some((s) => s.includes("/storage/v1/object/public/avatars/"))).toBe(true);
    // Not verified, so no gold badge: only the super admin sets that.
    await expect(page.getByText("Verified artist")).toHaveCount(0);
  } finally {
    await resetArtist(name);
  }
});
