"use client";

import { Gavel, Globe, LogOut, Megaphone, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PosterArt } from "@/components/stage/poster-art";
import { Avatar } from "@/components/ui/avatar";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { Section, Stats } from "@/components/ui/section";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { signOut, useSession } from "@/lib/auth/session";
import { acceptInvite, declineInvite, type CrewInvite } from "@/lib/data/my-crew";
import { useMyProfile } from "@/lib/data/my-profile";
import { findCrew, findProfile, handleForUser, type ResultLine } from "@/lib/mock/people";
import { hasSupabase } from "@/lib/supabase/env";
import { resetRegistrations } from "@/lib/mock/registrations-store";

type Summary = {
  name: string;
  handle?: string;
  city: string;
  stats: { value: string; label: string }[];
  /** Null hides the results section. */
  results: ResultLine[] | null;
  crew: { id: string; name: string } | null;
};

/** PRO-1 and PRO-4: my profile and results, account actions, and deleting the account. */
export function MyProfile() {
  return hasSupabase ? <LiveMyProfile /> : <PreviewMyProfile />;
}

function PreviewMyProfile() {
  const { session } = useSession();
  if (!session) return null;
  const profile = findProfile(handleForUser(session.userId));
  const crew = session.captainCrewIds.map(findCrew).find(Boolean);
  return (
    <ProfileScreen
      summary={{
        name: profile?.name ?? session.name,
        handle: profile?.handle,
        city: profile?.city ?? "",
        stats: profile?.stats ?? [],
        results: profile?.kind === "dancer" ? profile.results : null,
        crew: crew ? { id: crew.id, name: crew.name } : null,
      }}
    />
  );
}

function LiveMyProfile() {
  const { session } = useSession();
  const { data, refresh } = useMyProfile(session?.userId ?? null);
  if (!session) return null;
  return (
    <ProfileScreen
      summary={{
        name: data?.name || session.name,
        handle: data?.handle ?? undefined,
        city: data?.city ?? "",
        stats: data?.stats ?? [],
        results: data && !data.artist ? data.results : data?.results.length ? data.results : null,
        crew: data?.crew ?? null,
      }}
      invites={data?.invites ?? []}
      onAnswered={refresh}
    />
  );
}

function ProfileScreen({
  summary,
  invites = [],
  onAnswered,
}: {
  summary: Summary;
  invites?: CrewInvite[];
  onAnswered?: () => void;
}) {
  const router = useRouter();
  const { session } = useSession();
  const [deleting, setDeleting] = useState(false);
  if (!session) return null;

  const { name, crew } = summary;
  const organizes = session.accountRoles.includes("organizer");
  const artist = session.accountRoles.includes("artist");

  async function answer(invite: CrewInvite, accept: boolean) {
    const result = accept
      ? await acceptInvite(invite.crewId)
      : await declineInvite(invite.crewId, session!.userId);
    if (!result.ok) return toast(result.message);
    toast(accept ? `You joined ${invite.name}` : "Invite declined");
    onAnswered?.();
  }

  function leave() {
    signOut();
    router.push("/");
  }

  function deleteAccount() {
    setDeleting(false);
    resetRegistrations();
    signOut();
    toast("Preview only: nothing was deleted");
    router.push("/");
  }

  return (
    <div className="flex flex-col">
      <PosterArt
        art="primary"
        ghost={session.name}
        className="wide:lg:-mx-10 wide:lg:px-10 -mx-4.5 -mt-3 h-28 px-4.5"
      />
      <div className="relative -mt-9 flex items-end justify-between gap-3">
        <Avatar name={name} size="xl" ring={artist ? "gold" : "a"} />
        {summary.handle && (
          <Link
            href={`/profile/${summary.handle}`}
            className="bg-surface-raised flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold"
          >
            <Globe aria-hidden className="size-4" />
            Public profile
          </Link>
        )}
      </div>

      <h1 className="display-title mt-3 text-4xl">
        <span className="text-gradient">{name}</span>
      </h1>
      <p className="text-muted flex flex-wrap items-center gap-x-2 text-[13px]">
        {summary.city}
        {crew && (
          <span className="text-accent flex items-center gap-1 font-semibold">
            <Users aria-hidden className="size-4" />
            {crew.name} · captain
          </span>
        )}
      </p>

      {summary.stats.length > 0 && (
        <div className="mt-4">
          <Stats items={summary.stats} />
        </div>
      )}

      {invites.length > 0 && (
        <Section title="Crew invites">
          <ul className="flex flex-col gap-2 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3">
            {invites.map((invite) => (
              <li
                key={invite.crewId}
                className="rounded-card bg-surface flex flex-wrap items-center gap-2 border p-3"
              >
                <span className="min-w-0 flex-1 font-semibold">{invite.name}</span>
                <Button size="sm" onClick={() => void answer(invite, true)}>
                  Join
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void answer(invite, false)}>
                  Decline
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {summary.results && (
        <Section title="Results">
          <p className="text-muted -mt-1 mb-2 text-xs">Added after each event is published.</p>
          {summary.results.length === 0 && (
            <p className="text-muted text-[13px]">No results yet.</p>
          )}
          <ul className="flex flex-col gap-2 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3">
            {summary.results.map((result) => (
              <li key={result.event}>
                <LinkRow
                  href={`/dancer/events/${result.slug}`}
                  leading={
                    <Pill tone={result.place === "1st" ? "gold" : "neutral"}>{result.place}</Pill>
                  }
                  title={result.event}
                  note={result.note}
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Account">
        <ul className="flex flex-col gap-2 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3">
          {crew && (
            <li>
              <LinkRow
                href={`/crew/${crew.id}`}
                leading={<Users aria-hidden className="text-accent size-5.5" />}
                title="Manage my crew"
                note={crew.name}
              />
            </li>
          )}
          {!crew && (
            <li>
              <LinkRow
                href="/crew/new"
                leading={<Users aria-hidden className="text-accent size-5.5" />}
                title="Create a crew"
                note="Register crew battles as captain"
              />
            </li>
          )}
          <li>
            <LinkRow
              href="/artist"
              leading={<Gavel aria-hidden className="text-accent size-5.5" />}
              title="Artist profile"
              note={artist ? "Bio, videos and events judged" : "Turn on your public artist page"}
            />
          </li>
          {!organizes && (
            <li>
              <LinkRow
                href="/dancer/become-organizer"
                leading={<Megaphone aria-hidden className="text-accent size-5.5" />}
                title="Become an organizer"
                note="Run events and receive payments"
              />
            </li>
          )}
        </ul>
        <div className="mt-4 flex flex-col gap-2">
          <Button variant="secondary" block onClick={leave}>
            <LogOut aria-hidden className="size-4.5" />
            Log out
          </Button>
          <Button variant="danger" block onClick={() => setDeleting(true)}>
            <Trash2 aria-hidden className="size-4.5" />
            Delete my account
          </Button>
        </div>
      </Section>

      <Sheet open={deleting} onClose={() => setDeleting(false)} title="Delete your account?">
        <p className="text-muted mb-4 text-[13px]">
          Your profile and tickets are removed. Your results stay in event records under “Deleted
          user”. This cannot be undone.
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="secondary" block onClick={() => setDeleting(false)}>
            Keep my account
          </Button>
          <Button variant="danger" block onClick={deleteAccount}>
            Delete my account
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
