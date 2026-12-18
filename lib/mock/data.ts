// Sample events and categories for the UI build. Step 4 replaces this with Supabase queries.
// All names, events and amounts are made up. Times are UTC, money is in paise.

import type { JudgingMethod } from "@/lib/events/templates";

export type EventStatus = "upcoming" | "live" | "past";

export const formatLabels = {
  "1v1": "1v1",
  "2v2": "2v2",
  "3v3": "3v3",
  crew: "Crew battle",
  seven_to_smoke: "7 to smoke",
  timed_battle: "Timed battle",
  audition: "Audition",
  solo_stage: "Solo stage",
  group_choreo: "Group choreography",
  workshop: "Workshop",
  /** Tickets for people who only watch (EVT-1). Not a competition format. */
  audience: "Audience ticket",
} as const;

export type Format = keyof typeof formatLabels;

export type MockEvent = {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  status: EventStatus;
  startsAt: string;
  endsAt: string;
  /** The ticket window. Missing for sample data and older events: no extra limit. */
  ticketsOpenAt?: string;
  ticketsCloseAt?: string;
  city: string;
  venue: string;
  /** The venue pin, once the organizer has picked it on the map. */
  lat?: number;
  lng?: number;
  organizer: { name: string; verified: boolean };
  styles: string[];
  /** Which colour leads the poster art, until organizers upload posters. */
  art: "primary" | "secondary";
  judges: {
    name: string;
    /** The role, for example "Head judge". */
    specialty: string;
    /** A profile page on the site. Judges an organizer lists by hand have none. */
    handle?: string;
    achievement?: string;
    about?: string;
    imageUrl?: string;
    /** Saved handles or links by network (see lib/events/judge-profile). */
    socials?: Partial<Record<"instagram" | "youtube" | "facebook" | "x" | "website", string>>;
  }[];
  schedule: { time: string; label: string }[];
  /** Past events only, for example "312 dancers". */
  turnout?: string;
};

export type MockCategory = {
  id: string;
  eventId: string;
  name: string;
  /** The dance style the category sits under. Missing for sample data, audience tickets and older events. */
  style?: string;
  format: Format;
  about: string;
  pricePaise: number;
  perCrew?: boolean;
  /** Dancers on stage for a crew entry. */
  teamSize?: number;
  capacity: number;
  seatsLeft: number;
  closesAt: string;
  /** How it is judged. Missing for sample data, which falls back to the format's own settings. */
  judging?: {
    method: JudgingMethod;
    rounds: number;
    judges: number;
    criteria: string[];
    note: string;
    /** Prize text for 1st, 2nd and 3rd place; blank means none. */
    prizes: string[];
  };
};

const stageNight = { name: "Stage Night Collective", verified: true };

const upcoming: MockEvent[] = [
  {
    id: "winter-clash",
    slug: "winter-clash-2026",
    name: "Winter Clash 2026",
    shortName: "Winter Clash",
    status: "upcoming",
    startsAt: "2026-12-26T05:30:00Z",
    endsAt: "2026-12-26T15:30:00Z",
    city: "Bengaluru",
    venue: "Koramangala Indoor Stadium",
    organizer: stageNight,
    styles: ["Breaking", "Hip-hop", "Contemporary"],
    art: "primary",
    judges: [
      { name: "B-boy Kaizen", specialty: "Breaking · head judge", handle: "kaizen" },
      { name: "Lumen", specialty: "Popping · Hip-hop", handle: "lumen" },
      { name: "Mira Kapoor", specialty: "Contemporary · Choreo", handle: "mira-kapoor" },
    ],
    schedule: [
      { time: "10:30", label: "Gates open · check-in" },
      { time: "11:00", label: "1v1 prelims" },
      { time: "13:30", label: "1v1 Top 16 to Top 8" },
      { time: "14:00", label: "Crew 5v5 bracket" },
      { time: "16:00", label: "Solo Stage" },
      { time: "19:30", label: "Finals and awards" },
    ],
  },
  {
    id: "cypher-city-3",
    slug: "cypher-city-vol-3",
    name: "Cypher City Vol.3",
    shortName: "Cypher City Vol.3",
    status: "upcoming",
    startsAt: "2027-01-10T06:30:00Z",
    endsAt: "2027-01-10T14:30:00Z",
    city: "Mumbai",
    venue: "Andheri Sports Complex",
    organizer: { name: "Cypher City Crew", verified: true },
    styles: ["Hip-hop", "Popping"],
    art: "secondary",
    judges: [{ name: "Lumen", specialty: "Popping · Hip-hop", handle: "lumen" }],
    schedule: [
      { time: "12:00", label: "Check-in" },
      { time: "13:00", label: "Prelims" },
      { time: "18:00", label: "Finals" },
    ],
  },
  {
    id: "krump-kingdom",
    slug: "krump-kingdom",
    name: "Krump Kingdom",
    shortName: "Krump Kingdom",
    status: "upcoming",
    startsAt: "2027-02-06T08:30:00Z",
    endsAt: "2027-02-06T15:30:00Z",
    city: "Pune",
    venue: "Balewadi Hall 2",
    organizer: { name: "Buck Session", verified: false },
    styles: ["Krump", "Breaking"],
    art: "secondary",
    judges: [],
    schedule: [],
  },
  {
    id: "pop-lock-delhi",
    slug: "pop-lock-delhi",
    name: "Pop Lock Delhi",
    shortName: "Pop Lock Delhi",
    status: "upcoming",
    startsAt: "2027-02-21T07:30:00Z",
    endsAt: "2027-02-21T14:30:00Z",
    city: "Delhi",
    venue: "Siri Fort Auditorium",
    organizer: { name: "Lock N Pop Collective", verified: false },
    styles: ["Popping", "Locking"],
    art: "primary",
    judges: [],
    schedule: [],
  },
];

const live: MockEvent[] = [
  {
    id: "kochi-groove",
    slug: "kochi-groove-open",
    name: "Kochi Groove Open",
    shortName: "Kochi Groove",
    status: "live",
    startsAt: "2026-12-09T05:30:00Z",
    endsAt: "2026-12-09T15:30:00Z",
    city: "Kochi",
    venue: "Marine Drive Hall",
    organizer: { name: "Groove Theory Collective", verified: true },
    styles: ["Hip-hop", "Breaking"],
    art: "primary",
    judges: [{ name: "Mira Kapoor", specialty: "Contemporary · Choreo", handle: "mira-kapoor" }],
    schedule: [
      { time: "11:00", label: "Check-in" },
      { time: "14:00", label: "Crew 5v5 bracket" },
      { time: "19:00", label: "Final and awards" },
    ],
  },
];

type PastSeed = [
  id: string,
  name: string,
  startsAt: string,
  city: string,
  venue: string,
  style: string,
  turnout: string,
];

const pastSeeds: PastSeed[] = [
  [
    "cypher-city-2",
    "Cypher City Vol.2",
    "2026-11-14T06:30:00Z",
    "Mumbai",
    "Andheri Sports Complex",
    "Breaking",
    "312 dancers",
  ],
  [
    "monsoon-jam",
    "Monsoon Jam",
    "2026-08-09T06:30:00Z",
    "Bengaluru",
    "Indiranagar Club Hall",
    "Breaking",
    "188 dancers",
  ],
  [
    "street-kings",
    "Street Kings",
    "2026-06-20T06:30:00Z",
    "Chennai",
    "Nungambakkam Arena",
    "Hip-hop",
    "24 crews",
  ],
  [
    "floor-wars",
    "Floor Wars",
    "2026-04-11T06:30:00Z",
    "Pune",
    "Balewadi Hall 2",
    "Breaking",
    "96 dancers",
  ],
  [
    "solo-spotlight",
    "Solo Spotlight",
    "2026-03-07T06:30:00Z",
    "Mysuru",
    "Kalamandira",
    "Contemporary",
    "40 dancers",
  ],
  [
    "delhi-lock-in",
    "Delhi Lock-In",
    "2026-01-24T06:30:00Z",
    "Delhi",
    "Siri Fort Auditorium",
    "Popping",
    "72 dancers",
  ],
];

const past: MockEvent[] = pastSeeds.map(
  ([id, name, startsAt, city, venue, style, turnout], index) => ({
    id,
    slug: id,
    name,
    shortName: name,
    status: "past",
    startsAt,
    endsAt: startsAt.replace("06:30", "14:30"),
    city,
    venue,
    organizer: stageNight,
    styles: [style],
    art: index % 2 ? "secondary" : "primary",
    judges: [],
    schedule: [],
    turnout,
  }),
);

export const events: readonly MockEvent[] = [...live, ...upcoming, ...past];

type CategorySeed = Omit<MockCategory, "closesAt">;

const seeds: CategorySeed[] = [
  {
    id: "wc-1v1-breaking",
    eventId: "winter-clash",
    name: "1v1 Breaking",
    format: "1v1",
    about: "Prelims, then Top 16 bracket",
    pricePaise: 30000,
    capacity: 64,
    seatsLeft: 12,
  },
  {
    id: "wc-crew-5v5",
    eventId: "winter-clash",
    name: "Crew Battle 5v5",
    format: "crew",
    about: "Top 8 bracket · 3 rounds",
    pricePaise: 150000,
    perCrew: true,
    teamSize: 5,
    capacity: 16,
    seatsLeft: 3,
  },
  {
    id: "wc-solo-stage",
    eventId: "winter-clash",
    name: "Solo Stage",
    format: "solo_stage",
    about: "Choreo · 2 min · 5 criteria",
    pricePaise: 50000,
    capacity: 40,
    seatsLeft: 20,
  },
  {
    id: "cc3-1v1",
    eventId: "cypher-city-3",
    name: "1v1 Hip-hop",
    format: "1v1",
    about: "Audition, then Top 8",
    pricePaise: 25000,
    capacity: 48,
    seatsLeft: 40,
  },
  {
    id: "kk-1v1",
    eventId: "krump-kingdom",
    name: "1v1 Krump",
    format: "1v1",
    about: "Top 16 bracket",
    pricePaise: 20000,
    capacity: 32,
    seatsLeft: 30,
  },
  {
    id: "pld-2v2",
    eventId: "pop-lock-delhi",
    name: "2v2 Popping",
    format: "2v2",
    about: "Top 8 bracket",
    pricePaise: 35000,
    capacity: 24,
    seatsLeft: 0,
  },
  {
    id: "kgo-crew",
    eventId: "kochi-groove",
    name: "Crew 5v5",
    format: "crew",
    about: "Top 8 bracket · 3 rounds",
    pricePaise: 120000,
    perCrew: true,
    teamSize: 5,
    capacity: 8,
    seatsLeft: 0,
  },
  {
    id: "cc2-1v1",
    eventId: "cypher-city-2",
    name: "1v1 Breaking",
    format: "1v1",
    about: "Top 16 bracket",
    pricePaise: 25000,
    capacity: 64,
    seatsLeft: 0,
  },
  {
    id: "mj-1v1",
    eventId: "monsoon-jam",
    name: "1v1 Breaking",
    format: "1v1",
    about: "Top 8 bracket",
    pricePaise: 25000,
    capacity: 32,
    seatsLeft: 0,
  },
  {
    id: "sk-crew",
    eventId: "street-kings",
    name: "Crew 5v5",
    format: "crew",
    about: "Top 8 bracket",
    pricePaise: 120000,
    perCrew: true,
    teamSize: 5,
    capacity: 24,
    seatsLeft: 0,
  },
  {
    id: "fw-1v1",
    eventId: "floor-wars",
    name: "1v1 Breaking",
    format: "1v1",
    about: "Top 8 bracket",
    pricePaise: 20000,
    capacity: 32,
    seatsLeft: 0,
  },
  {
    id: "ss-solo",
    eventId: "solo-spotlight",
    name: "Solo Stage",
    format: "solo_stage",
    about: "Choreo · 2 min",
    pricePaise: 40000,
    capacity: 40,
    seatsLeft: 0,
  },
  {
    id: "dli-1v1",
    eventId: "delhi-lock-in",
    name: "1v1 Popping",
    format: "1v1",
    about: "Top 8 bracket",
    pricePaise: 30000,
    capacity: 32,
    seatsLeft: 0,
  },
];

/** Registration closes the evening before the event. */
export const categories: readonly MockCategory[] = seeds.map((seed) => {
  const start = events.find((event) => event.id === seed.eventId)!.startsAt;
  return { ...seed, closesAt: new Date(Date.parse(start) - 17 * 60 * 60 * 1000).toISOString() };
});

export const entries = [{ id: "bk-0042", categoryId: "wc-1v1-breaking" }] as const;

export const findEvent = (id: string) => events.find((e) => e.id === id);
export const findEventBySlug = (slug: string) => events.find((e) => e.slug === slug);
export const findCategory = (id: string) => categories.find((c) => c.id === id);
export const findEntry = (id: string) => entries.find((e) => e.id === id);
export const categoriesOf = (eventId: string) => categories.filter((c) => c.eventId === eventId);

export function lowestPrice(eventId: string) {
  const prices = categoriesOf(eventId).map((c) => c.pricePaise);
  return prices.length ? Math.min(...prices) : null;
}

export const eventsByStatus = (status: EventStatus) =>
  events
    .filter((e) => e.status === status)
    .sort((a, b) =>
      status === "past"
        ? b.startsAt.localeCompare(a.startsAt)
        : a.startsAt.localeCompare(b.startsAt),
    );
