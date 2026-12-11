"use client";

import { Monitor, Smartphone } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const KEY = "bk-view";
const listeners = new Set<() => void>();
let choice: boolean | null = null;

/** Remembered on this computer. Private windows may block storage, so every access is guarded. */
function isPhoneView() {
  if (choice === null) {
    try {
      choice = localStorage.getItem(KEY) === "phone";
    } catch {
      choice = false;
    }
  }
  return choice;
}

function setPhoneView(phone: boolean) {
  choice = phone;
  try {
    localStorage.setItem(KEY, phone ? "phone" : "wide");
  } catch {
    // The choice still holds until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * On a tablet or laptop the app fills the screen. This button changes it to the phone layout and
 * back, and nothing else changes it. The `wide:` classes in globals.css follow the choice.
 */
export function ViewToggle({ className }: { className?: string }) {
  const phone = useSyncExternalStore(subscribe, isPhoneView, () => false);

  useEffect(() => {
    document.documentElement.dataset.view = phone ? "phone" : "wide";
  }, [phone]);

  const Icon = phone ? Monitor : Smartphone;
  const label = phone ? "Full view" : "Phone view";
  return (
    <button
      type="button"
      title={label}
      onClick={() => setPhoneView(!phone)}
      className={cn(
        "bg-surface-raised fixed right-2 bottom-24 z-30 hidden min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border text-[13px] font-semibold shadow-lg md:flex xl:right-4 xl:px-4 print:hidden",
        className,
      )}
    >
      <Icon aria-hidden className="size-4.5" />
      {/* Narrower screens have no side margin, so the button shrinks to its icon. */}
      <span className="sr-only xl:not-sr-only">{label}</span>
    </button>
  );
}
