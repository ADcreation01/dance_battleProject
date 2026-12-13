import { ExternalLink, Gavel, MapPin, Quote, ShieldCheck, Sparkles, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PosterArt } from "@/components/stage/poster-art";
import { ResultList } from "@/components/stage/result-list";
import { EditProfileLink } from "@/components/profile/edit-profile-link";
import { LiveVideo } from "@/components/profile/live-video";
import { Avatar } from "@/components/ui/avatar";
import { Section } from "@/components/ui/section";
import { ShareButton } from "@/components/ui/share-button";
import { getProfile } from "@/lib/data/catalogue-server";
import type { FeaturedEvent, SocialLink } from "@/lib/data/people-rows";
import { formatDate } from "@/lib/format";
import { events } from "@/lib/mock/data";
import { findCrewBySlug, findProfile, profiles, type ResultLine } from "@/lib/mock/people";
import { hasSupabase } from "@/lib/supabase/env";
import { shareMeta } from "@/lib/site";
import { videoEmbed } from "@/lib/video/embed";

// Drawn on every visit: an artist who saves their profile is sent here and must see the change at
// once (a copy kept for a minute would show the old page). Only the page's own data is read.
export const dynamic = "force-dynamic";

/** What the page shows, from the database or from the sample data. */
type View = {
  name: string;
  city: string;
  headline?: string;
  artist: boolean;
  verified: boolean;
  /** PRO-3: the artist declared they have been a judge. Judge details show only then. */
  judge: boolean;
  bio: string;
  styles: string[];
  crew: { slug: string; name: string } | null;
  stats: { value: string; label: string }[];
  results: ResultLine[];
  /** Top events: events they judge, newest first. */
  featured: (FeaturedEvent & { art?: "primary" | "secondary" })[];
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
      judge: page.artist !== null && page.judge,
      bio: page.bio,
      styles: page.styles,
      crew: page.crew,
      stats:
        page.artist !== null && page.judge
          ? [{ value: String(page.judgedCount), label: "Events judged" }, ...page.stats]
          : page.stats,
      results: page.results,
      featured: page.featured,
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
    headline:
      profile.kind === "artist" && profile.headline.includes("Judge")
        ? profile.headline
        : undefined,
    artist: profile.kind === "artist",
    verified: profile.kind === "artist" && profile.verified,
    // The sample artists are all judges, so their page keeps the judge details.
    judge: profile.kind === "artist" && profile.headline.includes("Judge"),
    bio: profile.kind === "artist" ? profile.bio : "",
    styles: profile.styles,
    crew: crew ? { slug: crew.slug, name: crew.name } : null,
    stats:
      profile.kind === "artist" && !profile.headline.includes("Judge")
        ? profile.stats.filter((stat) => stat.label !== "Events judged")
        : profile.stats,
    results: profile.kind === "dancer" ? profile.results : [],
    featured: events
      .filter((e) => e.judges.some((j) => j.handle === profile.handle))
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
      .slice(0, 6)
      .map((e) => ({
        slug: e.slug,
        name: e.name,
        startsAt: e.startsAt,
        city: e.city,
        upcoming: e.status !== "past",
        posterUrl: null,
        art: e.art,
      })),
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

// Style tags cycle through the three accent tints so a row of them looks lively, not like a list.
const tints = [
  "border-primary/50 bg-primary/20",
  "border-secondary/60 bg-secondary/25",
  "border-accent/50 bg-accent/15",
];

export default async function ProfilePage({ params }: PageProps<"/profile/[handle]">) {
  const { handle } = await params;
  const profile = await load(handle);
  if (!profile) notFound();
  const { verified, crew, featured } = profile;
  const hasAbout = profile.artist && Boolean(profile.bio);

  return (
    <div className="mx-auto w-full max-w-5xl">
      {/* Hero: the banner fades into the page, so the name sits on the stage, not on a box. */}
      <div className="relative h-56 overflow-hidden rounded-b-[2.5rem] sm:h-64 lg:h-80">
        <PosterArt
          art={verified ? "gold" : "primary"}
          ghost={profile.bannerUrl ? undefined : profile.name.split(" ").at(-1)}
          className="absolute inset-0"
        />
        {profile.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- a banner from our own storage
          <img src={profile.bannerUrl} alt="" className="absolute inset-0 size-full object-cover" />
        )}
        <div
          aria-hidden
          className="from-background via-background/30 absolute inset-0 bg-linear-to-t to-transparent"
        />
        <div className="absolute top-3 right-4 flex items-center gap-2">
          {profile.artist && <EditProfileLink handle={handle} />}
          <ShareButton title={profile.name} />
        </div>
      </div>

      <div className="px-4 pb-6 lg:px-6">
        <div className="relative -mt-16 flex items-end gap-4 lg:-mt-20">
          <div className={verified ? "button-glow rounded-full" : "rounded-full"}>
            <Avatar
              name={profile.name}
              ring={verified ? "gold" : "a"}
              size="2xl"
              src={profile.avatarUrl}
            />
          </div>
          <div className="mb-1 flex flex-wrap gap-1.5">
            <span className="bg-surface-raised flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold tracking-wide uppercase">
              <Sparkles aria-hidden className="text-accent size-3.5" />
              {profile.artist ? "Artist" : "Dancer"}
            </span>
            {profile.judge && (
              <span className="bg-surface-raised flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold tracking-wide uppercase">
                <Gavel aria-hidden className="text-accent size-3.5" />
                Judge
              </span>
            )}
            {verified && (
              <span className="text-gold border-gold/60 bg-gold/10 flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold tracking-wide uppercase">
                <ShieldCheck aria-hidden className="size-3.5" /> Verified
              </span>
            )}
          </div>
        </div>

        <h1 className="display-title mt-4 text-5xl leading-[0.95] lg:text-7xl">
          <span className="text-gradient">{profile.name}</span>
        </h1>
        <p className="text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <span className="text-foreground font-semibold">@{handle}</span>
          <span className="flex items-center gap-1.5">
            <MapPin aria-hidden className="size-4 shrink-0" />
            {profile.city}
            {profile.headline && ` · ${profile.headline}`}
          </span>
          {crew && (
            <Link
              href={`/crews/${crew.slug}`}
              className="text-accent flex min-h-11 items-center gap-1.5 font-semibold"
            >
              <Users aria-hidden className="size-4" /> {crew.name}
            </Link>
          )}
        </p>

        {profile.styles.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {profile.styles.map((style, n) => (
              <li
                key={style}
                className={`flex min-h-9 items-center rounded-full border px-4 text-[13px] font-semibold ${tints[n % tints.length]}`}
              >
                {style}
              </li>
            ))}
          </ul>
        )}

        {profile.stats.length > 0 && (
          <dl
            className={`mt-6 grid gap-3 ${profile.stats.length > 3 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}
          >
            {profile.stats.map((item) => (
              <div
                key={item.label}
                className="rounded-card bg-surface tile-tint flex flex-col items-center border px-2 py-4 text-center"
              >
                <dd className="display-title text-gradient order-1 text-4xl lg:text-5xl">
                  {item.value}
                </dd>
                <dt className="text-muted order-2 mt-1 text-[11px] font-semibold tracking-wide uppercase">
                  {item.label}
                </dt>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-2 grid gap-x-8 lg:grid-cols-[1.5fr_1fr]">
          <div>
            {hasAbout && (
              <Section title="About" className="reveal-on-scroll">
                <figure className="rounded-card bg-surface relative border p-5 pl-6">
                  <Quote
                    aria-hidden
                    className="text-primary/60 absolute -top-3 left-4 size-8 fill-current"
                  />
                  <p className="text-[15px] leading-relaxed whitespace-pre-line">{profile.bio}</p>
                </figure>
              </Section>
            )}

            {profile.artist && profile.videos.length > 0 && (
              <Section title="Watch" className="reveal-on-scroll">
                {/* Phones swipe sideways; shorts are tall, other videos wide. Each plays by itself
                    while it is on screen. */}
                <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
                  {profile.videos.map((url) => {
                    const video = videoEmbed(url);
                    const tall = video.kind !== "link" && video.vertical;
                    return (
                      <li
                        key={url}
                        className={`shrink-0 snap-start ${tall ? "w-[46%] sm:w-52" : "w-[86%] sm:w-80"}`}
                      >
                        {video.kind === "link" ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Watch on ${video.label}`}
                            className="art-primary card-lift rounded-card relative flex aspect-video items-end overflow-hidden border p-4"
                          >
                            <span className="bg-background/70 absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide uppercase backdrop-blur">
                              {video.label}
                            </span>
                            <span className="text-foreground/90 flex items-center gap-2 text-sm font-semibold">
                              Watch <ExternalLink aria-hidden className="size-4" />
                            </span>
                          </a>
                        ) : (
                          <LiveVideo
                            src={video.src}
                            thumb={video.thumb}
                            vertical={video.vertical}
                            label={video.label}
                            href={url}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}

            {profile.artist && profile.judge && (
              <Section title="Top events" className="reveal-on-scroll">
                {featured.length ? (
                  <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
                    {featured.map((event) => (
                      <li key={event.slug} className="w-[62%] shrink-0 snap-start sm:w-48">
                        <Link
                          href={`/event/${event.slug}`}
                          className="card-lift rounded-card group relative block aspect-[4/5] overflow-hidden border"
                        >
                          {event.posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- an event poster from our own storage
                            <img
                              src={event.posterUrl}
                              alt=""
                              loading="lazy"
                              className="absolute inset-0 size-full object-cover"
                            />
                          ) : (
                            <PosterArt
                              art={event.art ?? "primary"}
                              ghost={event.name.split(" ")[0]}
                              className="absolute inset-0"
                            />
                          )}
                          <span
                            aria-hidden
                            className="from-background/95 via-background/40 absolute inset-0 bg-linear-to-t to-transparent"
                          />
                          {event.upcoming && (
                            <span className="bg-accent text-background absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide uppercase">
                              Upcoming
                            </span>
                          )}
                          <span className="absolute inset-x-0 bottom-0 p-3.5">
                            <span className="display-name block text-xl leading-tight">
                              {event.name}
                            </span>
                            <span className="text-muted mt-0.5 block text-xs">
                              {formatDate(event.startsAt)}
                              {event.city && ` · ${event.city}`}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted bg-surface rounded-card border p-4 text-[13px]">
                    Events they judge show up here.
                  </p>
                )}
              </Section>
            )}
          </div>

          <div>
            {profile.links.length > 0 && (
              <Section title="Find me" className="reveal-on-scroll">
                <ul className="flex flex-col gap-2">
                  {profile.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-surface card-lift rounded-card flex min-h-14 items-center justify-between gap-3 border px-4 font-semibold"
                      >
                        {link.label}
                        <ExternalLink aria-hidden className="text-accent size-4.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            {(!profile.artist || profile.results.length > 0) && (
              <Section title="Results" className="reveal-on-scroll">
                <ResultList results={profile.results} />
              </Section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
