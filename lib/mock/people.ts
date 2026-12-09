// Sample dancer, artist and crew profiles. All people are made up.

export type ResultLine = { place: string; event: string; slug: string; note: string };

type Base = {
  handle: string;
  name: string;
  city: string;
  styles: string[];
  stats: { value: string; label: string }[];
};

export type ArtistProfile = Base & {
  kind: "artist";
  verified: boolean;
  headline: string;
  bio: string;
};

export type DancerProfile = Base & {
  kind: "dancer";
  crewSlug?: string;
  results: ResultLine[];
};

export const profiles: readonly (ArtistProfile | DancerProfile)[] = [
  {
    kind: "artist",
    handle: "kaizen",
    name: "B-boy Kaizen",
    city: "Bengaluru",
    headline: "Judge · Teacher",
    verified: true,
    styles: ["Breaking", "Toprock", "Power"],
    bio: "Two-time national champion. Judges for footwork, originality and musicality. Runs the Sunday foundations class at Koramangala.",
    stats: [
      { value: "42", label: "Events judged" },
      { value: "18", label: "Workshops" },
      { value: "12", label: "Years" },
    ],
  },
  {
    kind: "artist",
    handle: "lumen",
    name: "Lumen",
    city: "Mumbai",
    headline: "Judge · Choreographer",
    verified: true,
    styles: ["Popping", "Hip-hop"],
    bio: "Popper and choreographer. Looks for control, texture and how well a dancer rides the track.",
    stats: [
      { value: "19", label: "Events judged" },
      { value: "30", label: "Workshops" },
      { value: "9", label: "Years" },
    ],
  },
  {
    kind: "artist",
    handle: "mira-kapoor",
    name: "Mira Kapoor",
    city: "Kochi",
    headline: "Judge · Choreographer",
    verified: false,
    styles: ["Contemporary", "Choreography"],
    bio: "Contemporary dancer and stage choreographer. Judges for storytelling, technique and presence.",
    stats: [
      { value: "11", label: "Events judged" },
      { value: "14", label: "Workshops" },
      { value: "8", label: "Years" },
    ],
  },
  {
    kind: "dancer",
    handle: "raze",
    name: "B-boy Raze",
    city: "Bengaluru",
    styles: ["Breaking"],
    crewSlug: "rhythm-republic",
    stats: [
      { value: "3", label: "Titles" },
      { value: "7", label: "Top 4" },
      { value: "21", label: "Battles won" },
    ],
    results: [
      {
        place: "1st",
        event: "Cypher City Vol.2",
        slug: "cypher-city-2",
        note: "1v1 Breaking · Nov 2026",
      },
      {
        place: "Top 4",
        event: "Monsoon Jam",
        slug: "monsoon-jam",
        note: "1v1 Breaking · Aug 2026",
      },
      {
        place: "1st",
        event: "Street Kings",
        slug: "street-kings",
        note: "Crew 5v5 with Rhythm Republic · Jun 2026",
      },
    ],
  },
];

export type Crew = {
  id: string;
  slug: string;
  name: string;
  city: string;
  styles: string[];
  stats: { value: string; label: string }[];
  members: { name: string; role: "Captain" | "Member"; handle?: string }[];
  results: ResultLine[];
};

export const crews: readonly Crew[] = [
  {
    id: "rhythm-republic",
    slug: "rhythm-republic",
    name: "Rhythm Republic",
    city: "Bengaluru",
    styles: ["Breaking", "Hip-hop"],
    stats: [
      { value: "2", label: "Titles" },
      { value: "5", label: "Members" },
      { value: "12", label: "Battles won" },
    ],
    members: [
      { name: "B-boy Raze", role: "Captain", handle: "raze" },
      { name: "Tara", role: "Member" },
      { name: "Sly", role: "Member" },
      { name: "Tempo", role: "Member" },
      { name: "Isha", role: "Member" },
    ],
    results: [
      { place: "1st", event: "Street Kings", slug: "street-kings", note: "Crew 5v5 · Jun 2026" },
    ],
  },
];

export const findProfile = (handle: string) => profiles.find((p) => p.handle === handle);
export const findCrewBySlug = (slug: string) => crews.find((c) => c.slug === slug);
export const findCrew = (id: string) => crews.find((c) => c.id === id);

/** Which sample profile belongs to each preview account. Step 4 reads the real profile. */
export const handleForUser = (userId: string) => (userId === "u-kaizen" ? "kaizen" : "raze");
