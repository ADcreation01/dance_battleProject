"use client";

import { useSession } from "@/lib/auth/session";

export function Greeting() {
  const { session } = useSession();
  return (
    <div className="pt-1 pb-1">
      <h1 className="display-title slide-up text-5xl leading-[0.95]">
        Hey <span className="text-gradient">{session?.name ?? "there"}</span>
      </h1>
      <p className="text-muted mt-1.5 text-[15px]">Your battles, tickets and what is coming up.</p>
    </div>
  );
}
