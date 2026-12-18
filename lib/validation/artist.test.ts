import { describe, expect, it } from "vitest";
import { cleanPhone, isVideoLink, parseArtist, type ArtistInput } from "./artist";

const valid: ArtistInput = {
  name: "Kaizen",
  handle: "kaizen",
  city: "Mumbai",
  bio: "Breaker and judge.",
  styles: ["Breaking"],
  videos: ["https://www.youtube.com/watch?v=abc123"],
  judge: true,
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
      judge: false,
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

describe("PRO-3 phone number, one per artist", () => {
  // The same cases as supabase/tests/artist_one_account.test.sql (private.clean_phone).
  it("turns what people type into 10 digits", () => {
    expect(cleanPhone("98450 12345")).toBe("9845012345");
    expect(cleanPhone("+91 98450 12345")).toBe("9845012345");
    expect(cleanPhone("098450-12345")).toBe("9845012345");
    expect(cleanPhone("919845012345")).toBe("9845012345");
  });

  it("refuses numbers that are not Indian mobile numbers", () => {
    expect(cleanPhone("12345")).toBeNull();
    expect(cleanPhone("5845012345")).toBeNull();
    expect(cleanPhone("98450123456")).toBeNull();
    expect(cleanPhone("")).toBeNull();
    expect(cleanPhone("not a number")).toBeNull();
  });
});

describe("PRO-3 an artist's styles match the event styles", () => {
  const base = {
    name: "Raze",
    handle: "raze",
    city: "Pune",
    bio: "",
    videos: [],
    judge: false,
    instagram: "",
    youtube: "",
    website: "",
  };

  it("keeps several styles, including ones the artist typed, up to 40 letters each", () => {
    const long = "x".repeat(40);
    const result = parseArtist({ ...base, styles: ["Breaking", "Tutting", long] });
    expect(result.ok).toBe(true);
    expect(parseArtist({ ...base, styles: ["x".repeat(41)] }).ok).toBe(false);
  });
});
