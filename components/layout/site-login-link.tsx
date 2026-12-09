"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { useSession } from "@/lib/auth/session";

export function SiteLoginLink() {
  const { status } = useSession();
  const signedIn = status === "signed-in";
  return (
    <Link
      href={signedIn ? "/dancer" : "/login"}
      className={buttonClass({ variant: "secondary", size: "sm" })}
    >
      {signedIn ? "Open app" : "Log in"}
    </Link>
  );
}
