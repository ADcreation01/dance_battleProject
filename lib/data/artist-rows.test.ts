import { describe, expect, it } from "vitest";
import type { ArtistValues } from "@/lib/validation/artist";
import { formFromProfile, ownImage, socialsFrom, videosOf } from "./artist-rows";

const values: ArtistValues = {
  name: "Kaizen",
  handle: "kaizen",
  city: "Mumbai",
  bio: "",
  styles: [],
  judge: false,
  videos: ["https://youtu.be/abc"],
  instagram: "@kaizen",
  youtube: "",
  website: "https://kaizen.example.com",
};

describe("PRO-3 artist profile rows", () => {
  it("keeps socials this form does not know, and drops what was cleared", () => {
    const next = socialsFrom(
      { youtube: "@old", tiktok: "kz", videos: ["https://youtu.be/x"] },
      values,
    );
    expect(next).toEqual({
      tiktok: "kz",
      instagram: "@kaizen",
      website: "https://kaizen.example.com",
      videos: ["https://youtu.be/abc"],
    });
    expect(socialsFrom(next, { ...values, videos: [], website: "" })).toEqual({
      tiktok: "kz",
      instagram: "@kaizen",
    });
  });

  it("shows only valid video links from the stored socials", () => {
    expect(
      videosOf({
        videos: ["https://youtu.be/a", "http://youtu.be/b", 5, "https://evil.example/c"],
      }),
    ).toEqual(["https://youtu.be/a"]);
    expect(videosOf(null)).toEqual([]);
    expect(videosOf({ videos: "https://youtu.be/a" })).toEqual([]);
  });

  it("starts the form from the profile row", () => {
    const form = formFromProfile({
      name: "Kaizen",
      handle: null,
      city: null,
      bio: null,
      styles: ["Breaking"],
      socials: { instagram: "@kaizen", videos: ["https://youtu.be/a"] },
      judge_declared: true,
    });
    expect(form).toMatchObject({
      handle: "",
      city: "",
      bio: "",
      styles: ["Breaking"],
      judge: true,
      instagram: "@kaizen",
      videos: ["https://youtu.be/a"],
    });
  });

  it("only shows pictures kept in our own public storage", () => {
    const base = "http://127.0.0.1:54321";
    const ours = `${base}/storage/v1/object/public/banners/u/banner.jpg?v=1`;
    expect(ownImage(ours, base)).toBe(ours);
    expect(ownImage("https://evil.example/pixel.jpg", base)).toBeNull();
    expect(ownImage(`${base}/storage/v1/object/sign/payment-proofs/x.jpg`, base)).toBeNull();
    expect(ownImage(null, base)).toBeNull();
    expect(ownImage(ours, "")).toBeNull();
  });
});
