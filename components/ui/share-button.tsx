"use client";

import { Share2 } from "lucide-react";
import { toast } from "./toast";

/** Opens the phone's share sheet, or copies the link where there is none. */
export function ShareButton({ title, path }: { title: string; path?: string }) {
  async function share() {
    const url = path ? new URL(path, window.location.origin).href : window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast("Link copied");
      }
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast("Could not share. Copy the address bar instead.");
      }
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label="Share"
      className="bg-background/60 grid size-11 shrink-0 place-items-center rounded-full border"
    >
      <Share2 aria-hidden className="size-4.5" />
    </button>
  );
}
