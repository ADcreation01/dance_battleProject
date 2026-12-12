import { MapPin } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PosterArt } from "@/components/stage/poster-art";
import { ResultList } from "@/components/stage/result-list";
import { Avatar } from "@/components/ui/avatar";
import { Pill } from "@/components/ui/badge";
import { LinkRow } from "@/components/ui/link-row";
import { Section, Stats } from "@/components/ui/section";
import { ShareButton } from "@/components/ui/share-button";
import { getCrewPage } from "@/lib/data/catalogue-server";
import { crews, findCrewBySlug, type Crew } from "@/lib/mock/people";
import { hasSupabase } from "@/lib/supabase/env";
import { shareMeta } from "@/lib/site";

export const revalidate = 60;

export function generateStaticParams() {
  return hasSupabase ? [] : crews.map((crew) => ({ slug: crew.slug }));
}

async function load(slug: string): Promise<Crew | null> {
  if (!hasSupabase) return findCrewBySlug(slug) ?? null;
  return (await getCrewPage(slug)) as Crew | null;
}

export async function generateMetadata({ params }: PageProps<"/crews/[slug]">): Promise<Metadata> {
  const crew = await load((await params).slug);
  if (!crew) return {};
  return shareMeta(crew.name, `${crew.styles.join(", ")} crew from ${crew.city}`);
}

export default async function CrewPage({ params }: PageProps<"/crews/[slug]">) {
  const crew = await load((await params).slug);
  if (!crew) notFound();

  return (
    <div className="mx-auto w-full max-w-2xl">
      <PosterArt
        art="secondary"
        ghost={crew.name.split(" ")[0]}
        className="h-44 rounded-b-[2rem] lg:h-56"
      />
      <div className="px-4 pb-4">
        <div className="relative -mt-10 flex items-end justify-between gap-3">
          <Avatar name={crew.name} ring="b" size="xl" />
          <ShareButton title={crew.name} />
        </div>
        <h1 className="display-title mt-3 text-4xl">{crew.name}</h1>
        <p className="text-muted mt-1 flex items-center gap-1.5 text-[13px]">
          <MapPin aria-hidden className="size-4 shrink-0" />
          {crew.city}
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {crew.styles.map((style) => (
            <li key={style}>
              <Pill>{style}</Pill>
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <Stats items={crew.stats} />
        </div>

        <Section title="Members">
          <ul className="flex flex-col gap-2">
            {crew.members.map((member) => (
              <li key={member.name}>
                {member.handle ? (
                  <LinkRow
                    href={`/profile/${member.handle}`}
                    leading={<Avatar name={member.name} />}
                    title={member.name}
                    note={member.role}
                  />
                ) : (
                  <div className="rounded-card bg-surface flex min-h-16 items-center gap-3 border px-4 py-3">
                    <Avatar name={member.name} ring="none" />
                    <span>
                      <span className="block font-semibold">{member.name}</span>
                      <span className="text-muted block text-xs">{member.role}</span>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Results">
          <ResultList results={crew.results} />
        </Section>
      </div>
    </div>
  );
}
