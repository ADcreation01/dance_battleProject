"use client";

import { Crown, UserMinus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Avatar } from "@/components/ui/avatar";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { UndoBar } from "@/components/ui/undo-bar";
import {
  inviteMember,
  removeMember,
  transferCaptaincy,
  useMyCrew,
  type CrewMemberRow,
} from "@/lib/data/my-crew";
import { lazyResolver } from "@/lib/forms/lazy-resolver";
import { useHydrated } from "@/lib/hooks/use-hydrated";

type InviteInput = { email: string };

const resolver = lazyResolver<InviteInput, InviteInput>(async () => {
  const [{ standardSchemaResolver }, { inviteSchema }] = await Promise.all([
    import("@hookform/resolvers/standard-schema"),
    import("@/lib/validation/registration"),
  ]);
  return standardSchemaResolver<InviteInput, unknown, InviteInput>(inviteSchema);
});

/** PRO-2 on the database: invite by email, remove, and hand the captaincy to an active member. */
export function LiveCrewManager({ crewId }: { crewId: string }) {
  const ready = useHydrated();
  const { state, refresh } = useMyCrew(crewId);
  // A removed member disappears at once and is only deleted when the undo bar runs out.
  const [removing, setRemoving] = useState<CrewMemberRow | null>(null);
  const [handOver, setHandOver] = useState<CrewMemberRow | null>(null);
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteInput>({ resolver, defaultValues: { email: "" } });

  if (state.status === "loading") {
    return (
      <div aria-busy="true" className="flex flex-col gap-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (state.status === "missing") {
    return (
      <p role="alert" className="text-muted text-[13px]">
        We could not load this crew. Check your connection and reload the page.
      </p>
    );
  }

  const { crew } = state;
  const members = crew.members.filter((m) => m.userId !== removing?.userId);

  async function invite({ email }: InviteInput) {
    setBusy(true);
    const result = await inviteMember(crewId, email);
    setBusy(false);
    if (!result.ok) return toast(result.message);
    reset();
    refresh();
    toast("Invite sent");
  }

  async function finishRemoval(member: CrewMemberRow) {
    setRemoving(null);
    const result = await removeMember(crewId, member.userId);
    if (!result.ok) toast(result.message);
    refresh();
  }

  async function transfer(to: CrewMemberRow) {
    setHandOver(null);
    const result = await transferCaptaincy(crewId, to.userId);
    if (!result.ok) return toast(result.message);
    refresh();
    toast(`${to.name} is now captain`);
  }

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="members" className="flex flex-col gap-2">
        <h2 id="members" className="display-name text-lg">
          Members ({members.filter((m) => !m.invited).length})
        </h2>
        <ul className="flex flex-col gap-2">
          {members.map((member) => (
            <li key={member.userId}>
              <Card className="flex items-center gap-3">
                <Avatar name={member.name} ring={member.role === "Captain" ? "gold" : "none"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{member.name}</span>
                  <span className="text-muted flex items-center gap-1 text-xs">
                    {member.role === "Captain" && (
                      <Crown aria-hidden className="text-gold size-3.5" />
                    )}
                    {member.role}
                  </span>
                </span>
                {member.invited && <Pill tone="warning">Invited</Pill>}
                {member.role !== "Captain" && (
                  <>
                    {!member.invited && (
                      <Button variant="secondary" size="sm" onClick={() => setHandOver(member)}>
                        Make captain
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setRemoving(member)}
                      aria-label={
                        member.invited
                          ? `Cancel invite for ${member.name}`
                          : `Remove ${member.name}`
                      }
                      className="bg-surface-raised grid size-11 shrink-0 place-items-center rounded-full border"
                    >
                      <UserMinus aria-hidden className="size-4.5" />
                    </button>
                  </>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="invite">
        <h2 id="invite" className="display-name mb-2 text-lg">
          Invite a dancer
        </h2>
        <form
          method="post"
          noValidate
          onSubmit={handleSubmit(invite)}
          className="flex flex-col gap-3"
        >
          <Field
            label="Their email"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="off"
            error={errors.email?.message}
            {...register("email")}
          />
          <p className="text-muted text-xs">
            They need a Battlekrew account with this email. The invite shows up on their profile.
          </p>
          <Button type="submit" disabled={!ready || busy} variant="secondary" block>
            Send invite
          </Button>
        </form>
      </section>

      <Sheet open={handOver !== null} onClose={() => setHandOver(null)} title="Make captain?">
        <p className="text-muted mb-4 text-[13px]">
          {handOver?.name} will manage the crew and register it for events. You stay a member.
        </p>
        <div className="flex flex-col gap-2">
          <Button block onClick={() => handOver && void transfer(handOver)}>
            Make {handOver?.name} captain
          </Button>
          <Button variant="secondary" block onClick={() => setHandOver(null)}>
            Keep me as captain
          </Button>
        </div>
      </Sheet>

      {removing && (
        <UndoBar
          message={`${removing.invited ? "Invite cancelled" : "Removed"}: ${removing.name}`}
          onUndo={() => setRemoving(null)}
          onDone={() => void finishRemoval(removing)}
        />
      )}
    </div>
  );
}
