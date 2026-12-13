"use client";

import { ExternalLink, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * PRO-3: an artist's video that plays on its own, muted and looping, while it is on screen. It
 * stops (and leaves the page's memory) when scrolled away, so a row of videos costs one player at
 * a time on a phone. With reduced motion or the page's motion pause switched on, nothing plays by
 * itself: the picture stays, and the link opens the video on its own site.
 */
export function LiveVideo({
  src,
  thumb,
  vertical,
  label,
  href,
}: {
  src: string;
  thumb: string | null;
  vertical: boolean;
  label: string;
  href: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const [mayPlay, setMayPlay] = useState(false);

  useEffect(() => {
    const check = () =>
      setMayPlay(
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
          document.documentElement.dataset.motion !== "paused",
      );
    check();
    // The motion toggle in the header changes this attribute.
    const watch = new MutationObserver(check);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const seen = new IntersectionObserver(
      ([entry]) => setOnScreen(entry?.isIntersecting ?? false),
      {
        threshold: 0.6,
      },
    );
    seen.observe(node);
    return () => seen.disconnect();
  }, []);

  const playing = onScreen && mayPlay;

  return (
    <div
      ref={box}
      className={cn(
        "rounded-card art-primary relative overflow-hidden border",
        vertical ? "aspect-[9/16]" : "aspect-video",
      )}
    >
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element -- a picture from the video site while the player loads
        <img
          src={thumb}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {playing ? (
        <iframe
          src={src}
          title={`${label} video`}
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          className={cn(
            "pointer-events-none absolute inset-0 size-full border-0",
            // A wide video fills a tall tile edge to edge, like a short.
            !vertical && "scale-[1.02]",
          )}
        />
      ) : (
        <span className="bg-foreground text-background absolute top-1/2 left-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full">
          <Play aria-hidden className="size-6 translate-x-0.5 fill-current" />
        </span>
      )}
      <span className="bg-background/70 absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide uppercase backdrop-blur">
        {label}
      </span>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open on ${label.split(" ")[0]} with sound`}
        className="bg-background/70 absolute right-3 bottom-3 grid size-11 place-items-center rounded-full backdrop-blur"
      >
        <ExternalLink aria-hidden className="size-4.5" />
      </a>
    </div>
  );
}
