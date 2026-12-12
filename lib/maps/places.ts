// EVT-1: venue search and the map pin. Search is OpenStreetMap's free Nominatim service and the map is
// OpenStreetMap tiles, so no key, card or paid plan is needed. Nominatim's rules: one search per tap
// (never while typing), asked from the browser so the visitor's own address is the one counted.

export type Place = {
  /** The venue's own name, for example "Koramangala Indoor Stadium". */
  name: string;
  city: string;
  /** The full address line, to tell two places with the same name apart. */
  label: string;
  lat: number;
  lng: number;
};

export type Pin = { lat: number; lng: number };

const SEARCH = "https://nominatim.openstreetmap.org/search";

/** Where to look for a venue. Results are limited to India, five at most. */
export function searchUrl(query: string): string {
  const params = new URLSearchParams({
    q: query.trim(),
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "in",
  });
  return `${SEARCH}?${params}`;
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Valid coordinates on Earth. */
export const isPin = (lat: unknown, lng: unknown): lat is number =>
  typeof lat === "number" &&
  typeof lng === "number" &&
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

/** Six decimals is about 10 cm, plenty for a venue door. */
export const roundPin = (value: number) => Math.round(value * 1e6) / 1e6;

/** Turns a Nominatim answer into places. Anything that is not a place with coordinates is dropped. */
export function parsePlaces(json: unknown): Place[] {
  if (!Array.isArray(json)) return [];
  const places: Place[] = [];
  for (const item of json) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const lat = Number(row.lat);
    const lng = Number(row.lon);
    if (!isPin(lat, lng)) continue;
    const label = text(row.display_name);
    const address = (row.address && typeof row.address === "object" ? row.address : {}) as Record<
      string,
      unknown
    >;
    const city =
      text(address.city) ||
      text(address.town) ||
      text(address.village) ||
      text(address.state_district) ||
      text(address.county);
    const name = text(row.name) || label.split(",")[0]?.trim() || "";
    if (!name) continue;
    places.push({ name, city, label: label || name, lat: roundPin(lat), lng: roundPin(lng) });
  }
  return places;
}

/** Opens the place in Google Maps, which is free to link to and needs no key. */
export function googleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
