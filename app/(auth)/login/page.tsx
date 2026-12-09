import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountPicker } from "@/components/auth/account-picker";
import { OtpLogin } from "@/components/auth/otp-login";
import { Brand } from "@/components/layout/brand";
import { PageSkeleton } from "@/components/ui/states";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="stage-glow mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4.5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-8">
      <Brand />
      <h1 className="display-title text-5xl">
        Step into
        <br />
        the cypher.
      </h1>
      {hasSupabase ? (
        <p className="text-muted">
          Log in with your email. We send you a code, so there is no password.
        </p>
      ) : (
        <p className="text-muted">
          Preview only: pick a sample account. Set the Supabase address to switch on the real login.
        </p>
      )}
      <Suspense fallback={<PageSkeleton />}>
        {hasSupabase ? <OtpLogin /> : <AccountPicker />}
      </Suspense>
    </main>
  );
}
