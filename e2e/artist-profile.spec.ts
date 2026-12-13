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
  await db.from("artist_contacts").delete().in("user_id", [ids.dancerUser, ids.organizerUser]);
  await must(
    db
      .from("profiles")
      .update({
        name,
        handle: null,
        city: null,
        bio: null,
        styles: [],
        judge_declared: false,
        socials: {},
        avatar_url: null,
        banner_url: null,
      })
      .eq("id", ids.dancerUser)
      .select("id"),
  );
  await db.from("profiles").update({ handle: null }).eq("handle", "e2e-taken");
  await db.from("event_staff").delete().eq("user_id", ids.dancerUser).eq("event_id", ids.event);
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
  // PRO-3: this artist has joined one event as a judge. The page shows it only if they declare it.
  await must(
    admin()
      .from("event_staff")
      .insert({ event_id: ids.event, user_id: ids.dancerUser, role: "judge", status: "active" })
      .select("id"),
  );
  try {
    // PRO-3: another artist already uses this number, so a second account cannot take it.
    await must(
      admin()
        .from("artist_contacts")
        .insert({ user_id: ids.organizerUser, phone: "9845012345" })
        .select("user_id"),
    );
    const artist = await as("dancer");
    await artist.goto("/artist");
    await artist.getByLabel("Phone number").fill("98450 12345");
    await artist.getByRole("button", { name: "Turn on my artist profile" }).click();
    await expect(artist.getByText(/already belongs to another artist profile/)).toBeVisible();
    await artist.getByLabel("Phone number").fill("12345");
    await artist.getByRole("button", { name: "Turn on my artist profile" }).click();
    await expect(artist.getByText("Enter a 10-digit Indian mobile number")).toBeVisible();
    await artist.getByLabel("Phone number").fill("+91 98450 12399");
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

    // PRO-3: saving sends the artist to their public page, where Edit profile leads back.
    await expect(artist).toHaveURL(/\/profile\/e2e-artist$/);
    await expect(artist.getByRole("heading", { name: "E2E Artist" })).toBeVisible();
    // Not declared as a judge, so nothing about judging shows, even with an event joined as judge.
    await expect(artist.getByText("Events judged")).toHaveCount(0);
    await expect(artist.getByRole("heading", { name: "Top events" })).toHaveCount(0);
    await expect(artist.getByRole("main").getByText("Judge", { exact: true })).toHaveCount(0);
    // Once the artist profile exists the role pill reads Artist on every page, not only here.
    // (A phone shows the pill only in the app's own header, so it is checked on an app page.)
    const pill = artist.getByRole("button", { name: /Switch role/ });
    await artist.goto("/dancer/tickets");
    await expect(pill).toContainText("Artist");
    await artist.goto("/dancer/events");
    await expect(pill).toContainText("Artist");
    await artist.goto("/profile/e2e-artist");
    const edit = artist.getByRole("link", { name: "Edit profile" });
    await expect(edit).toBeVisible();
    await edit.click();
    await expect(artist).toHaveURL(/\/artist\/edit$/);
    await expect(artist.getByLabel("Name to show")).toHaveValue("E2E Artist");

    // The artist link opens the public page once the profile is done; only "Edit profile" opens the form.
    await artist.goto("/artist");
    await expect(artist).toHaveURL(/\/profile\/e2e-artist$/);
    await artist.getByRole("link", { name: "Edit profile" }).click();
    await expect(artist).toHaveURL(/\/artist\/edit$/);

    // Declaring "I have been a judge" brings the Judge tag, the count and the top events.
    await artist.getByLabel("I have been a judge").check();
    await artist.getByRole("button", { name: "Save profile" }).click();
    await expect(artist).toHaveURL(/\/profile\/e2e-artist$/);
    await expect(artist.getByRole("main").getByText("Judge", { exact: true })).toBeVisible();
    await expect(artist.getByText("Events judged")).toBeVisible();
    await expect(artist.getByRole("heading", { name: "Top events" })).toBeVisible();
    await expect(artist.getByRole("link", { name: /Winter Clash 2026/ })).toBeVisible();

    // The public page shows what was saved, with pictures from our own storage.
    await page.goto("/profile/e2e-artist");
    await expect(page.getByRole("link", { name: "Edit profile" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "E2E Artist" })).toBeVisible();
    await expect(page.getByText("Popping judge from Pune.")).toBeVisible();
    await expect(page.getByText("Popping", { exact: true })).toBeVisible();
    // The video plays on the page by itself once it scrolls into view (muted, looping).
    await page.getByRole("heading", { name: "Watch" }).scrollIntoViewIfNeeded();
    await expect(page.locator('iframe[src*="youtube-nocookie.com/embed/e2e123"]')).toBeAttached();
    await expect(page.getByRole("link", { name: /Open on YouTube/ })).toHaveAttribute(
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

    // A profile saved with only a name and a handle still opens its public page from the artist link,
    // not the form: city, bio and styles are optional to save.
    await must(
      admin()
        .from("profiles")
        .update({ city: null, bio: null, styles: [] })
        .eq("id", ids.dancerUser)
        .select("id"),
    );
    await artist.goto("/artist");
    await expect(artist).toHaveURL(/\/profile\/e2e-artist$/);
    await expect(artist.getByLabel("Name to show")).toHaveCount(0);
  } finally {
    await resetArtist(name);
  }
});
