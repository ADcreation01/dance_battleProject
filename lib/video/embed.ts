// PRO-3: how an artist's video link plays on their page. YouTube (including Shorts) and Vimeo play
// inside the page, muted and looping; Instagram does not allow that, so it stays a link.
// YouTube plays through youtube-nocookie.com, which sets no tracking cookies until someone presses
// play on the site itself.

export type VideoEmbed =
  | {
      kind: "youtube" | "vimeo";
      /** The player address, muted and looping, with no controls over the picture. */
      src: string;
      /** A picture shown while the player loads; null when the site has none to give. */
      thumb: string | null;
      /** Shorts are tall (9:16); everything else is wide (16:9). */
      vertical: boolean;
      label: string;
    }
  | { kind: "link"; label: string };

const idPattern = /^[A-Za-z0-9_-]{6,20}$/;

function youtubeId(url: URL): { id: string; vertical: boolean } | null {
  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  if (host === "youtu.be") {
    const id = parts[0] ?? "";
    return idPattern.test(id) ? { id, vertical: false } : null;
  }
  if (host !== "youtube.com") return null;
  if (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") {
    const id = parts[1] ?? "";
    return idPattern.test(id) ? { id, vertical: parts[0] === "shorts" } : null;
  }
  const id = url.searchParams.get("v") ?? "";
  return parts[0] === "watch" && idPattern.test(id) ? { id, vertical: false } : null;
}

/** What to do with a video link. Anything that is not a plain https link becomes a link card. */
export function videoEmbed(link: string): VideoEmbed {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return { kind: "link", label: "Video" };
  }
  if (url.protocol !== "https:") return { kind: "link", label: "Video" };

  const youtube = youtubeId(url);
  if (youtube) {
    const { id } = youtube;
    const query = new URLSearchParams({
      autoplay: "1",
      mute: "1",
      loop: "1",
      playlist: id,
      controls: "0",
      playsinline: "1",
      rel: "0",
      modestbranding: "1",
    });
    return {
      kind: "youtube",
      src: `https://www.youtube-nocookie.com/embed/${id}?${query}`,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      vertical: youtube.vertical,
      label: youtube.vertical ? "YouTube Short" : "YouTube",
    };
  }

  const host = url.hostname.replace(/^www\./, "");
  if (host === "vimeo.com") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (/^\d{4,12}$/.test(id)) {
      return {
        kind: "vimeo",
        src: `https://player.vimeo.com/video/${id}?autoplay=1&muted=1&loop=1&background=1`,
        thumb: null,
        vertical: false,
        label: "Vimeo",
      };
    }
    return { kind: "link", label: "Vimeo" };
  }
  if (host === "instagram.com") return { kind: "link", label: "Instagram" };
  return { kind: "link", label: host };
}
