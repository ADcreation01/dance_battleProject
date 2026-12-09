"use client";

// SHR-6: public live pages refresh every 5 seconds from a cached route, so a large audience does not
// hold live connections. Shows the last good data if a refresh fails, and pauses while the tab is hidden.
import { useEffect, useState } from "react";

export function usePolled<T>(url: string, initial: T, everyMs = 5000): T {
  const [data, setData] = useState<T>(initial);
  useEffect(() => {
    let stopped = false;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(url);
        if (res.ok && !stopped) setData((await res.json()) as T);
      } catch {
        // Keep what is on screen; the next refresh tries again.
      }
    };
    const timer = setInterval(() => void load(), everyMs);
    const wake = () => void load();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [url, everyMs]);
  return data;
}
