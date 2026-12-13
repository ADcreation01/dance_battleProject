import { describe, expect, it } from "vitest";
import { videoEmbed } from "./embed";

describe("PRO-3 artist videos play on the page", () => {
  it("plays a YouTube Short tall, muted and looping", () => {
    const v = videoEmbed("https://www.youtube.com/shorts/abc123XYZ_-");
    expect(v.kind).toBe("youtube");
    if (v.kind !== "link") {
      expect(v.vertical).toBe(true);
      expect(v.src).toContain("https://www.youtube-nocookie.com/embed/abc123XYZ_-?");
      expect(v.src).toContain("mute=1");
      expect(v.src).toContain("loop=1");
      expect(v.src).toContain("playlist=abc123XYZ_-");
    }
  });

  it("plays a normal YouTube link and a youtu.be link wide", () => {
    for (const link of [
      "https://www.youtube.com/watch?v=e2e123abc",
      "https://youtu.be/e2e123abc",
      "https://m.youtube.com/watch?v=e2e123abc",
    ]) {
      const v = videoEmbed(link);
      expect(v.kind).toBe("youtube");
      if (v.kind !== "link") expect(v.vertical).toBe(false);
    }
  });

  it("plays a Vimeo link in the Vimeo player", () => {
    const v = videoEmbed("https://vimeo.com/123456789");
    expect(v.kind).toBe("vimeo");
    if (v.kind !== "link") expect(v.src).toContain("https://player.vimeo.com/video/123456789?");
  });

  it("keeps Instagram as a link, since it cannot play in the page", () => {
    expect(videoEmbed("https://www.instagram.com/reel/abc/").kind).toBe("link");
  });

  it("never builds a player from a bad id, another site or a non-https link", () => {
    expect(videoEmbed("https://www.youtube.com/watch?v=<script>").kind).toBe("link");
    expect(videoEmbed("https://youtube.com.evil.example/watch?v=abcdefg1").kind).toBe("link");
    expect(videoEmbed("http://youtu.be/abcdefg1").kind).toBe("link");
    expect(videoEmbed("javascript:alert(1)").kind).toBe("link");
    expect(videoEmbed("not a link").kind).toBe("link");
  });
});
