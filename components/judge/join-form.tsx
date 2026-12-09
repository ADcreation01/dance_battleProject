"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { refreshSession } from "@/lib/auth/session";
import { joinEvent } from "@/lib/judge/joined";
import { eventCodes } from "@/lib/mock/judging";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";

/** JDG-1: join with the 6-digit event code and land on the event's current screen. */
export function JoinForm() {
  const router = useRouter();
  const ready = useHydrated();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function joinLive() {
    setBusy(true);
    try {
      const db = await getSupabase();
      const { data, error: failure } = await db.rpc("join_event_as_judge", { p_code: code });
      if (failure) {
        setError(failure.message);
      } else if (!data) {
        setError("That code does not match an event. Check it with the organizer.");
      } else {
        // The new judge role is on the account now: reload it, then open the event.
        await refreshSession();
        router.push(`/judge/${data}`);
        return;
      }
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  function join(event: React.FormEvent) {
    event.preventDefault();
    if (hasSupabase) {
      if (code.length < 6) return setError("Enter all 6 digits of the event code.");
      void joinLive();
      return;
    }
    const eventId = eventCodes[code];
    if (!eventId) {
      setError(
        code.length < 6
          ? "Enter all 6 digits of the event code."
          : "That code does not match an event. Check it with the organizer.",
      );
      return;
    }
    joinEvent(eventId);
    router.push(`/judge/${eventId}`);
  }

  return (
    <form method="post" noValidate onSubmit={join} className="flex flex-col gap-3.5">
      <Field
        label="Event code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="6 digits"
        className="font-mono text-2xl tracking-[0.3em]"
        icon={<KeyRound aria-hidden className="size-5" />}
        value={code}
        error={error}
        onChange={(change) => {
          setError("");
          setCode(change.target.value.replace(/\D/g, "").slice(0, 6));
        }}
      />
      <Button type="submit" disabled={!ready || busy} block>
        Join as judge
      </Button>
      {!hasSupabase && (
        <p className="text-warning text-xs">Preview only: the sample event code is 482915.</p>
      )}
    </form>
  );
}
