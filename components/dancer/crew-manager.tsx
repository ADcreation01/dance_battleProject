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
import { toast } from "@/components/ui/toast";
import { UndoBar } from "@/components/ui/undo-bar";
import { lazyResolver } from "@/lib/forms/lazy-resolver";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import type { Crew } from "@/lib/mock/people";

type Member = { name: string; role: "Captain" | "Member"; invited?: boolean };
type InviteInput = { email: string };

const resolver = lazyResolver<InviteInput, InviteInput>(async () => {
  const [{ standardSchemaResolver }, { inviteSchema }] = await Promise.all([
    import("@hookform/resolvers/standard-schema"),
    import("@/lib/validation/registration"),
  ]);
  return standardSchemaResolver<InviteInput, unknown, InviteInput>(inviteSchema);
});

/** PRO-2: invite members by email, remove them, and hand the captaincy to someone else. */
export function CrewManager({ crew }: { crew: Crew }) {
  const ready = useHydrated();
  const [members, setMembers] = useState<Member[]>(crew.members);
  const [removed, setRemoved] = useState<{ member: Member; index: number } | null>(null);
  const [handOver, setHandOver] = useState<Member | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteInput>({ resolver, defaultValues: { email: "" } });

  function remove(member: Member) {
    const index = members.findIndex((m) => m.name === member.name);
    setMembers((current) => current.filter((m) => m.name !== member.name));
    setRemoved({ member, index });
  }

  function undo() {
    if (!removed) return;
    setMembers((current) => {
      const next = [...current];
      next.splice(removed.index, 0, removed.member);
      return next;
    });
    setRemoved(null);
  }

  function invite({ email }: InviteInput) {
    setMembers((current) => [...current, { name: email, role: "Member", invited: true }]);
    reset();
    toast("Invite sent");
  }

  function transfer(to: Member) {
    setMembers((current) =>
      current.map((m) => ({
        ...m,
        role: m.name === to.name ? "Captain" : m.role === "Captain" ? "Member" : m.role,
      })),
    );
    setHandOver(null);
    toast(`${to.name} is now captain`);
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-warning text-[13px]">
        Preview only: changes stay on this screen until step 4.
      </p>

      <section aria-labelledby="members" className="flex flex-col gap-2">
        <h2 id="members" className="display-name text-xl">
          Members ({members.length})
        </h2>
        <ul className="flex flex-col gap-2">
          {members.map((member) => (
            <li key={member.name}>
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
                      onClick={() => remove(member)}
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
          <Button type="submit" disabled={!ready} variant="secondary" block>
            Send invite
          </Button>
        </form>
      </section>

      <Sheet open={handOver !== null} onClose={() => setHandOver(null)} title="Make captain?">
        <p className="text-muted mb-4 text-[13px]">
          {handOver?.name} will manage the crew and register it for events. You stay a member.
        </p>
        <div className="flex flex-col gap-2">
          <Button block onClick={() => handOver && transfer(handOver)}>
            Make {handOver?.name} captain
          </Button>
          <Button variant="secondary" block onClick={() => setHandOver(null)}>
            Keep me as captain
          </Button>
        </div>
      </Sheet>

      {removed && (
        <UndoBar
          message={`${removed.member.invited ? "Invite cancelled" : "Removed"}: ${removed.member.name}`}
          onUndo={undo}
          onDone={() => setRemoved(null)}
        />
      )}
    </div>
  );
}
