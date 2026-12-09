"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Drawing = { path: string; size: number };

/** One rectangle per run of dark squares, which keeps the drawing small. */
function toPath(rows: boolean[][]) {
  let path = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) x++;
      path += `M${start} ${y}h${x - start}v1h-${x - start}z`;
    }
  });
  return path;
}

/**
 * A QR code drawn as one SVG path. The library loads when the code is first shown, so it is not
 * part of the page's first load. Dark on light always, because phones need that to scan.
 */
export function QrCode({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const [drawing, setDrawing] = useState<Drawing | null>(null);

  useEffect(() => {
    let current = true;
    import("uqr").then(({ encode }) => {
      if (!current) return;
      // A border of 4 squares is the quiet zone that scanners expect.
      const qr = encode(value, { ecc: "M", border: 4 });
      setDrawing({ path: toPath(qr.data), size: qr.size });
    });
    return () => {
      current = false;
    };
  }, [value]);

  return (
    <div className={cn("bg-paper text-ink aspect-square overflow-hidden rounded-xl", className)}>
      {drawing ? (
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${drawing.size} ${drawing.size}`}
          shapeRendering="crispEdges"
          className="size-full"
        >
          <path d={drawing.path} fill="currentColor" />
        </svg>
      ) : (
        <div role="status" className="grid size-full place-items-center text-xs">
          Loading code
        </div>
      )}
    </div>
  );
}
