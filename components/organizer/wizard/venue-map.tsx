"use client";

// EVT-1: the map with a pin the organizer can drag, or move by tapping. OpenStreetMap tiles, no key.
// This file is loaded only on the details step, so Leaflet stays out of every other page.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { roundPin, type Pin } from "@/lib/maps/places";

// India, until a pin is placed.
const INDIA: [number, number] = [22.5, 79];

const icon = L.divIcon({
  className: "",
  html: '<span class="bg-primary border-foreground block size-7 -rotate-45 rounded-full rounded-br-none border-2 shadow-lg"></span>',
  iconSize: [28, 28],
  iconAnchor: [4, 28],
});

export function VenueMap({
  pin,
  onPick,
  label,
}: {
  pin: Pin | null;
  onPick: (pin: Pin) => void;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  // Made once. Tapping the map or dragging the pin reports the new place.
  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { zoomControl: true, attributionControl: false }).setView(
      INDIA,
      4,
      { animate: false },
    );
    L.control.attribution({ prefix: false }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) =>
      pick.current({ lat: roundPin(e.latlng.lat), lng: roundPin(e.latlng.lng) }),
    );
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  // Follows the chosen pin: a search result, a tap or a draft opened again.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!pin) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const at: [number, number] = [pin.lat, pin.lng];
    if (!marker.current) {
      const made = L.marker(at, { icon, draggable: true, keyboard: false }).addTo(m);
      made.on("dragend", () => {
        const p = made.getLatLng();
        pick.current({ lat: roundPin(p.lat), lng: roundPin(p.lng) });
      });
      marker.current = made;
    } else {
      marker.current.setLatLng(at);
    }
    m.setView(at, Math.max(m.getZoom(), 16), { animate: false });
  }, [pin]);

  return (
    <div
      ref={box}
      role="application"
      aria-label={label}
      className="rounded-card relative isolate z-0 h-64 w-full overflow-hidden border"
    />
  );
}
