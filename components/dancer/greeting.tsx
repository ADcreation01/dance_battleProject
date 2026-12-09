"use client";

import { useSession } from "@/lib/auth/session";

export function Greeting() {
  const { session } = useSession();
  return (
    <div>
      <h1 className="display-title text-4xl">Hey {session?.name ?? "there"}</h1>
      <p className="text-muted text-[13px]">Your battles, tickets and what is coming up.</p>
    </div>
  );
}
