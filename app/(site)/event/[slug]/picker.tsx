"use client";

// One choice shared by the pass cards, the join form and the bottom bar of an event page, so they
// always agree. Someone who is not an artist starts on the audience ticket; an artist starts on the
// first category they can compete in. Picking by hand always wins.
import Link from "next/link";
import { createContext, useContext, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { useSession } from "@/lib/auth/session";
import { formatPrice } from "@/lib/format";
import type { MockCategory } from "@/lib/mock/data";
import { cn } from "@/lib/utils";
import { actionLabel } from "./action-label";

type Picker = {
  categories: readonly MockCategory[];
  picked: string | undefined;
  pick: (id: string) => void;
};

const PickerContext = createContext<Picker | null>(null);

export function usePicker(): Picker {
  const value = useContext(PickerContext);
  if (!value) throw new Error("usePicker needs a PickerProvider around it.");
  return value;
}

export function PickerProvider({
  categories,
  children,
}: {
  categories: readonly MockCategory[];
  children: React.ReactNode;
}) {
  const { status, session } = useSession();
  const [chosen, setChosen] = useState<string>();

  const open = categories.filter((c) => c.seatsLeft > 0);
  const competing = open.find((c) => c.format !== "audience");
  const audience = open.find((c) => c.format === "audience");
  const isArtist = session?.accountRoles.includes("artist") ?? false;
  // Until the login is known the page shows what the server sent; then non-artists move to the ticket.
  const fallback =
    status === "loading" || isArtist ? (competing ?? audience) : (audience ?? competing);
  const picked = (open.some((c) => c.id === chosen) ? chosen : undefined) ?? fallback?.id;

  return (
    <PickerContext.Provider value={{ categories, picked, pick: setChosen }}>
      {children}
    </PickerContext.Provider>
  );
}

/** A pass card that can be tapped to choose it. Links inside the card still work. */
export function PassFrame({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  children: React.ReactNode;
}) {
  const { picked, pick } = usePicker();
  const on = picked === id;
  return (
    <li
      data-picked={on}
      className="group card-lift reveal-on-scroll relative rounded-3xl transition-[filter] data-[picked=true]:drop-shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_75%,transparent)]"
    >
      <button
        type="button"
        aria-pressed={on}
        aria-label={`Select ${name}`}
        onClick={() => pick(id)}
        className="absolute inset-0 z-0 cursor-pointer rounded-3xl"
      />
      <div className="pointer-events-none relative z-10 h-full [&_a]:pointer-events-auto">
        {children}
      </div>
    </li>
  );
}

/** The bar at the bottom of a phone screen: the chosen pass, its price and the way in. */
export function StickyBar({ slug, className }: { slug: string; className?: string }) {
  const { categories, picked } = usePicker();
  const category = categories.find((c) => c.id === picked);
  if (!category) return null;
  const audience = category.format === "audience";
  return (
    <div className={className}>
      <p className="text-muted min-w-0 text-xs">
        <span className="block truncate">{category.name}</span>
        <span className="display-name text-foreground block text-2xl">
          {formatPrice(category.pricePaise)}
          {category.perCrew && <span className="text-muted text-xs"> / crew</span>}
        </span>
      </p>
      <Link
        href={`/dancer/register/${slug}?category=${category.id}`}
        className={cn(buttonClass(), "h-13 flex-1 rounded-full")}
      >
        {actionLabel(audience)}
      </Link>
    </div>
  );
}
