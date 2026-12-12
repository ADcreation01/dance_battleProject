import { MapPin, ShieldCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PosterArt } from "@/components/stage/poster-art";
import { ResultList } from "@/components/stage/result-list";
import { Avatar } from "@/components/ui/avatar";
import { Pill } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { Section, Stats } from "@/components/ui/section";
import { ShareButton } from "@/components/ui/share-button";
import { getProfile } from "@/lib/data/catalogue-server";
import type { SocialLink } from "@/lib/data/people-rows";
import { formatDate } from "@/lib/format";
import { events } from "@/lib/mock/data";
import { findCrewBySlug, findProfile, profiles, type ResultLine } from "@/lib/mock/people";
import { hasSupabase } from "@/lib/supabase/env";
import { shareMeta } from "@/lib/site";

export const revalidate = 60;

/** What the page shows, from the database or from the sample data. */
type View = {
  name: string;
  city: string;
  headline?: string;
  artist: boolean;
  verified: boolean;
  bio: string;
  styles: string[];
  crew: { slug: string; name: string } | null;
  stats: { value: string; label: string }[];
  results: ResultLine[];
  judging: { slug: string; name: string; startsAt: string; city: string }[];
  links: SocialLink[];
  videos: string[];
  avatarUrl: string | null;
  bannerUrl: string | null;
};

async function load(handle: string): Promise<View | null> {
  if (hasSupabase) {
    const page = await getProfile(handle);
    if (!page) return null;
    return {
      name: page.name,
      city: page.city,
      artist: page.artist !== null,
      verified: page.artist?.verified ?? false,
      bio: page.bio,
      styles: page.styles,
      crew: page.crew,
      stats: page.stats,
      results: page.results,
      judging: page.judging,
      links: page.links,
      videos: page.videos,
      avatarUrl: page.avatarUrl,
      bannerUrl: page.bannerUrl,
    };
  }
  const profile = findProfile(handle);
  if (!profile) return null;
  const crew =
    profile.kind === "dancer" && profile.crewSlug ? findCrewBySlug(profile.crewSlug) : null;
  return {
    name: profile.name,
    city: profile.city,
    headline: profile.kind === "artist" ? profile.headline : undefined,
    artist: profile.kind === "artist",
    verified: profile.kind === "artist" && profile.verified,
    bio: profile.kind === "artist" ? profile.bio : "",
    styles: profile.styles,
    crew: crew ? { slug: crew.slug, name: crew.name } : null,
    stats: profile.stats,
    results: profile.kind === "dancer" ? profile.results : [],
    judging: events
      .filter((e) => e.status !== "past" && e.judges.some((j) => j.handle === profile.handle))
      .map((e) => ({ slug: e.slug, name: e.name, startsAt: e.startsAt, city: e.city })),
    videos: [],
    avatarUrl: null,
    bannerUrl: null,
    // Sample links. Real ones come from the profile in the database.
    links: [
      { label: "Instagram", href: "https://www.instagram.com/" },
      {
        label: profile.kind === "artist" ? "Showreel" : "YouTube",
        href: "https://www.youtube.com/",
      },
    ],
  };
}

export function generateStaticParams() {
  return hasSupabase ? [] : profiles.map((profile) => ({ handle: profile.handle }));
}

export async function generateMetadata({
  params,
}: PageProps<"/profile/[handle]">): Promise<Metadata> {
  const profile = await load((await params).handle);
  if (!profile) return {};
  return shareMeta(profile.name, `${profile.styles.join(", ")} · ${profile.city}`);
}

export default async function ProfilePage({ params }: PageProps<"/profile/[handle]">) {
  const profile = await load((await params).handle);
  if (!profile) notFound();
  const { verified, crew, judging } = profile;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <PosterArt
        art={verified ? "gold" : "primary"}
        ghost={profile.bannerUrl ? undefined : profile.name.split(" ").at(-1)}
        className="h-44 rounded-b-[2rem] lg:h-56"
      >
        {profile.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- a banner from our own storage
          <img src={profile.bannerUrl} alt="" className="absolute inset-0 size-full object-cover" />
        )}
      </PosterArt>
      <div className="px-4 pb-4">
        <div className="relative -mt-10 flex items-end justify-between gap-3">
          <Avatar
            name={profile.name}
            ring={verified ? "gold" : "a"}
            size="xl"
            src={profile.avatarUrl}
          />
          <ShareButton title={profile.name} />
        </div>

        {verified && (
          <p className="text-gold border-gold/50 mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold tracking-wide uppercase">
            <ShieldCheck aria-hidden className="size-3.5" /> Verified artist
          </p>
        )}
        <h1 className="display-title mt-2 text-4xl">{profile.name}</h1>
        <p className="text-muted mt-1 flex items-center gap-1.5 text-[13px]">
          <MapPin aria-hidden className="size-4 shrink-0" />
          {profile.city}
          {profile.headline && ` · ${profile.headline}`}
        </p>
        {crew && (
          <Link
            href={`/crews/${crew.slug}`}
            className="text-accent flex min-h-11 items-center gap-1.5 text-[13px] font-semibold"
          >
            <Users aria-hidden className="size-4" /> {crew.name}
          </Link>
        )}

        <div className="my-4">
          <Stats items={profile.stats} />
        </div>
        <ul className="flex flex-wrap gap-1.5">
          {profile.styles.map((style) => (
            <li key={style}>
              <Pill>{style}</Pill>
            </li>
          ))}
        </ul>

        {profile.artist && (
          <>
            {profile.bio && <p className="mt-4">{profile.bio}</p>}
            {profile.videos.length > 0 && (
              <Section title="Videos">
                <ul className="flex flex-col gap-2">
                  {profile.videos.map((url) => (
                    <li key={url}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-control bg-surface text-accent flex min-h-14 items-center border px-4 text-[13px] font-semibold break-all"
                      >
                        {new URL(url).hostname.replace(/^www\./, "")}
                        <span className="text-muted ml-2 truncate font-normal">
                          {new URL(url).pathname}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            <Section title="Judging next">
              {judging.length ? (
                <ul className="flex flex-col gap-2">
                  {judging.map((event) => (
                    <li key={event.slug}>
                      <LinkRow
                        href={`/event/${event.slug}`}
                        title={event.name}
                        note={`${formatDate(event.startsAt)} · ${event.city}`}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">No events announced.</p>
              )}
            </Section>
          </>
        )}
        {(!profile.artist || profile.results.length > 0) && (
          <Section title="Results">
            <ResultList results={profile.results} />
          </Section>
        )}

        {profile.links.length > 0 && (
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {profile.links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass({ variant: "secondary" })}
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
