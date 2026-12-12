import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountPicker } from "@/components/auth/account-picker";
import { LoginHero } from "@/components/auth/login-hero";
import { OtpLogin } from "@/components/auth/otp-login";
import { PageSkeleton } from "@/components/ui/states";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[1.1fr_1fr]">
      <LoginHero />
      <section className="login-sheet relative -mt-7 rounded-t-[28px] border-t px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+2rem)] lg:mt-0 lg:flex lg:min-h-dvh lg:items-center lg:justify-center lg:rounded-none lg:border-t-0 lg:border-l lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-md">
          {/* The grab handle of a sheet. Looks only. */}
          <span
            aria-hidden
            className="bg-border mx-auto mb-5 block h-1 w-10 rounded-full lg:hidden"
          />
          <h2 className="display-name text-3xl">Log in or sign up</h2>
          {hasSupabase ? (
            <p className="text-muted mt-1.5 mb-5 text-[15px] leading-snug">
              Log in with your email. We send you a code, so there is no password.
            </p>
          ) : (
            <p className="text-muted mt-1.5 mb-5 text-[15px] leading-snug">
              Preview only: pick a sample account. Set the Supabase address to switch on the real
              login.
            </p>
          )}
          <Suspense fallback={<PageSkeleton />}>
            {hasSupabase ? <OtpLogin /> : <AccountPicker />}
          </Suspense>
          <p className="text-muted mt-6 text-center text-xs leading-relaxed">
            By continuing you agree to our{" "}
            <Link href="/terms" className="text-foreground underline underline-offset-2">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-foreground underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
