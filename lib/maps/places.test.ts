import { describe, expect, it } from "vitest";
import { googleMapsUrl, isPin, parsePlaces, roundPin, searchUrl } from "./places";

describe("EVT-1 venue search", () => {
  it("asks Nominatim for five places in India", () => {
    const url = new URL(searchUrl("  Koramangala Indoor Stadium "));
    expect(url.origin + url.pathname).toBe("https://nominatim.openstreetmap.org/search");
    expect(url.searchParams.get("q")).toBe("Koramangala Indoor Stadium");
    expect(url.searchParams.get("countrycodes")).toBe("in");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  it("turns results into places with a name, city and pin", () => {
    const places = parsePlaces([
      {
        lat: "12.93521234567",
        lon: "77.62451",
        name: "Koramangala Indoor Stadium",
        display_name: "Koramangala Indoor Stadium, Bengaluru, Karnataka, India",
        address: { city: "Bengaluru" },
      },
      {
        lat: "19.1",
        lon: "72.8",
        display_name: "Andheri Sports Complex, Mumbai, India",
        address: { town: "Andheri" },
      },
    ]);
    expect(places[0]).toEqual({
      name: "Koramangala Indoor Stadium",
      city: "Bengaluru",
      label: "Koramangala Indoor Stadium, Bengaluru, Karnataka, India",
      lat: 12.935212,
      lng: 77.62451,
    });
    expect(places[1]).toMatchObject({ name: "Andheri Sports Complex", city: "Andheri" });
  });

  it("drops anything that is not a place with real coordinates", () => {
    expect(parsePlaces({ error: "busy" })).toEqual([]);
    expect(
      parsePlaces([
        null,
        4,
        { lat: "x", lon: "y", name: "A" },
        { lat: "95", lon: "10", name: "B" },
      ]),
    ).toEqual([]);
  });

  it("checks a pin and rounds it", () => {
    expect(isPin(12.9, 77.6)).toBe(true);
    expect(isPin(91, 0)).toBe(false);
    expect(isPin(0, -181)).toBe(false);
    expect(isPin(NaN, 0)).toBe(false);
    expect(isPin(null, 0)).toBe(false);
    expect(roundPin(12.12345678)).toBe(12.123457);
  });

  it("links to the pin in Google Maps", () => {
    expect(googleMapsUrl(12.9352, 77.6245)).toBe(
      "https://www.google.com/maps/search/?api=1&query=12.9352,77.6245",
    );
  });
});
