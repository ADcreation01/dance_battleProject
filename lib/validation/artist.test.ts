import { describe, expect, it } from "vitest";
import { isVideoLink, parseArtist, type ArtistInput } from "./artist";

const valid: ArtistInput = {
  name: "Kaizen",
  handle: "kaizen",
  city: "Mumbai",
  bio: "Breaker and judge.",
  styles: ["Breaking"],
  videos: ["https://www.youtube.com/watch?v=abc123"],
  instagram: "@kaizen",
  youtube: "",
  website: "",
};

describe("PRO-3 artist profile form", () => {
  it("accepts a complete profile and cleans the handle", () => {
    const result = parseArtist({ ...valid, handle: "  @Kai_Zen " });
    expect(result.ok && result.data.handle).toBe("kai_zen");
  });

  it("accepts a profile with only a name and a handle", () => {
    const result = parseArtist({
      name: "A",
      handle: "abc",
      city: "",
      bio: "",
      styles: [],
      videos: [],
      instagram: "",
      youtube: "",
      website: "",
    });
    expect(result.ok).toBe(true);
  });

  it("says what to fix for each wrong field", () => {
    const result = parseArtist({
      ...valid,
      name: " ",
      handle: "a b",
      bio: "x".repeat(401),
      videos: ["https://example.com/video"],
      website: "http://insecure.example.com",
      instagram: "not a handle!",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual([
      "bio",
      "handle",
      "instagram",
      "name",
      "videos",
      "website",
    ]);
    expect(result.errors.handle).toBe("Use 3 to 30 letters, numbers, - or _.");
  });

  it("keeps styles and videos to a sensible number", () => {
    const styles = Array.from({ length: 11 }, (_, i) => `Style ${i}`);
    const videos = Array.from({ length: 7 }, (_, i) => `https://youtu.be/id${i}`);
    const result = parseArtist({ ...valid, styles, videos });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["styles", "videos"]);
  });

  it("takes video links from YouTube, Instagram and Vimeo over https only", () => {
    expect(isVideoLink("https://youtu.be/abc")).toBe(true);
    expect(isVideoLink("https://vimeo.com/123")).toBe(true);
    expect(isVideoLink("https://www.instagram.com/reel/abc/")).toBe(true);
    expect(isVideoLink("http://youtu.be/abc")).toBe(false);
    expect(isVideoLink("https://youtube.com.evil.example/abc")).toBe(false);
    expect(isVideoLink("javascript:alert(1)")).toBe(false);
  });
});
