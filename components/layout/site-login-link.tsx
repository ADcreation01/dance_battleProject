"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { useSession } from "@/lib/auth/session";
import { AccountLink } from "./account-link";
import { RoleSwitcher } from "./role-switcher";

/** "Log in" for visitors. Signed-in people get the app, and on wide screens their role and account. */
export function SiteLoginLink() {
  const { status } = useSession();
  const signedIn = status === "signed-in";
  return (
    <div className="flex items-center gap-2">
      {signedIn && (
        // A phone has these on the app's own header and tabs, and no room for them here.
        <div className="hidden items-center gap-2 md:flex">
          <RoleSwitcher />
          <AccountLink className="grid" />
        </div>
      )}
      <Link
        href={signedIn ? "/dancer" : "/login"}
        className={`${buttonClass({ variant: "secondary", size: "sm" })} rounded-full px-5`}
      >
        {signedIn ? "Open app" : "Log in"}
      </Link>
    </div>
  );
}
