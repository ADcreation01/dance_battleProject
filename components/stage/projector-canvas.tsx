"use client";

import { useSyncExternalStore } from "react";

const WIDTH = 1920;
const HEIGHT = 1080;

function subscribe(listener: () => void) {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
}

const fit = () => Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);

/** A 1920×1080 stage scaled to fill any projector or TV, with black bars if the shape differs. */
export function ProjectorCanvas({ children }: { children: React.ReactNode }) {
  const scale = useSyncExternalStore(subscribe, fit, () => 0);
  return (
    <main className="fixed inset-0 overflow-hidden bg-black">
      <div
        className="bg-background absolute top-1/2 left-1/2 overflow-hidden"
        style={{
          width: WIDTH,
          height: HEIGHT,
          transform: `translate(-50%, -50%) scale(${scale})`,
          // Hidden until the size is known, so it never flashes at full size.
          visibility: scale ? "visible" : "hidden",
        }}
      >
        {children}
      </div>
    </main>
  );
}
