"use client";

import { ExternalLink, MapPin, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/states";
import type { EventDraft } from "@/lib/events/draft";
import { googleMapsUrl, parsePlaces, searchUrl, type Pin, type Place } from "@/lib/maps/places";

const VenueMap = dynamic(() => import("./venue-map").then((m) => m.VenueMap), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});

type Status = "idle" | "loading" | "found" | "empty" | "error";

/**
 * EVT-1: find the venue by name, pick it, and confirm the pin on the map. The pin is required to
 * publish, so a visitor can always open the exact place in Google Maps.
 */
export function VenuePicker({
  draft,
  error,
  set,
}: {
  draft: EventDraft;
  error?: string;
  set: (patch: Partial<EventDraft>) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [places, setPlaces] = useState<Place[]>([]);
  // The search service allows one search a second, so a quick second tap waits.
  const lastSearch = useRef(0);
  const pin: Pin | null =
    draft.venueLat !== null && draft.venueLng !== null
      ? { lat: draft.venueLat, lng: draft.venueLng }
      : null;

  async function search() {
    const q = query.trim();
    if (q.length < 3 || status === "loading") return;
    setStatus("loading");
    const wait = Math.max(0, lastSearch.current + 1100 - Date.now());
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    lastSearch.current = Date.now();
    try {
      const response = await fetch(searchUrl(q), { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      const found = parsePlaces(await response.json());
      setPlaces(found);
      setStatus(found.length ? "found" : "empty");
    } catch {
      setPlaces([]);
      setStatus("error");
    }
  }

  function choose(place: Place) {
    set({
      venue: place.name,
      city: place.city || draft.city,
      venueLat: place.lat,
      venueLng: place.lng,
    });
    setPlaces([]);
    setStatus("idle");
  }

  return (
    <div className="flex flex-col gap-3">
      <form
        method="post"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
        className="flex items-end gap-2"
      >
        <div className="min-w-0 flex-1">
          <Field
            label="Search the venue"
            icon={<Search aria-hidden className="size-4.5 shrink-0" />}
            value={query}
            placeholder="Venue name and city"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          className="h-13"
          disabled={query.trim().length < 3 || status === "loading"}
        >
          {status === "loading" ? "Searching…" : "Search"}
        </Button>
      </form>

      <div aria-live="polite">
        {status === "found" && (
          <ul className="flex flex-col gap-2" aria-label="Venues found">
            {places.map((place) => (
              <li key={`${place.lat},${place.lng}`}>
                <button
                  type="button"
                  onClick={() => choose(place)}
                  className="rounded-control bg-surface flex min-h-14 w-full items-start gap-2.5 border px-3 py-2.5 text-left"
                >
                  <MapPin aria-hidden className="text-accent mt-0.5 size-4.5 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold">{place.name}</span>
                    <span className="text-muted block text-xs">{place.label}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {status === "empty" && (
          <p className="text-muted text-[13px]">
            No venue found. Try the venue name with the city, or tap the map to place the pin.
          </p>
        )}
        {status === "error" && (
          <p role="alert" className="text-danger text-[13px]">
            We could not search just now. Check your connection and try again, or tap the map to
            place the pin.
          </p>
        )}
      </div>

      <VenueMap
        pin={pin}
        label="Venue map. Tap to place the pin, or drag the pin."
        onPick={(p) => set({ venueLat: p.lat, venueLng: p.lng })}
      />
      <p className="text-muted text-xs">
        {pin
          ? "Drag the pin or tap the map to fix the exact spot."
          : "Search for the venue, or tap the map to place the pin. The pin is needed to publish."}
      </p>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
      {pin && (
        <a
          href={googleMapsUrl(pin.lat, pin.lng)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold"
        >
          Check it in Google Maps
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      )}
    </div>
  );
}
