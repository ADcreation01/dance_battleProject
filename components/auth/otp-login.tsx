"use client";

import { Mail, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoginField } from "./login-field";
import { safeNext } from "@/lib/auth/access";
import { getSupabase } from "@/lib/supabase/client";
import { googleLogin } from "@/lib/supabase/env";
import { codeSchema, emailSchema } from "@/lib/validation/login";

const RESEND_SECONDS = 30;

/** AUTH-1: log in with an email code, or Google. No password to remember. */
export function OtpLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState(
    params.get("error") === "link" ? "That login link did not work. Try again." : "",
  );
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  // Counts down before a new code can be asked for, so nobody hammers the email limit.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    const parsed = emailSchema.safeParse({ email });
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setError("");
    setBusy(true);
    const { error: failure } = await (
      await getSupabase()
    ).auth.signInWithOtp({
      email: parsed.data.email,
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (failure) {
      return setError(
        failure.status === 429
          ? "Too many codes asked for. Wait a minute, then try again."
          : "We could not send the code. Check your email address and try again.",
      );
    }
    setEmail(parsed.data.email);
    setStep("code");
    setWait(RESEND_SECONDS);
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    const parsed = codeSchema.safeParse({ code });
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setError("");
    setBusy(true);
    const { error: failure } = await (
      await getSupabase()
    ).auth.verifyOtp({
      email,
      token: parsed.data.code,
      type: "email",
    });
    if (failure) {
      setBusy(false);
      return setError("That code did not work. Check it, or ask for a new one.");
    }
    router.push(next);
  }

  async function google() {
    setError("");
    const { error: failure } = await (
      await getSupabase()
    ).auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (failure) setError("Google login did not start. Try the email code instead.");
  }

  return (
    <div className="flex flex-col gap-4">
      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-4" noValidate>
          <LoginField
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@example.com"
            icon={<Mail className="size-4.5" aria-hidden />}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={error}
          />
          <Button type="submit" block disabled={busy} className="h-14 rounded-full text-base">
            {busy ? "Sending…" : "Send me a code"}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-4" noValidate>
          <p className="text-muted text-sm">
            We sent a 6-digit code to <span className="text-foreground font-medium">{email}</span>.
          </p>
          <LoginField
            label="Code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            maxLength={7}
            className="font-mono text-xl tracking-[0.3em]"
            icon={<ShieldCheck className="size-4.5" aria-hidden />}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            error={error}
            // The code is the only thing to do on this screen.
            autoFocus
          />
          <Button type="submit" block disabled={busy} className="h-14 rounded-full text-base">
            {busy ? "Checking…" : "Log in"}
          </Button>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="flex-1 rounded-full"
              disabled={busy || wait > 0}
              onClick={() => void sendCode()}
            >
              {wait > 0 ? `Send again in ${wait}s` : "Send a new code"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="flex-1 rounded-full"
              onClick={() => {
                setStep("email");
                setCode("");
                setError("");
              }}
            >
              Use another email
            </Button>
          </div>
        </form>
      )}

      {googleLogin && step === "email" && (
        <>
          <div className="flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            <span className="text-muted text-xs">or</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button
            variant="secondary"
            block
            className="h-14 rounded-full text-base"
            onClick={() => void google()}
          >
            Continue with Google
          </Button>
        </>
      )}
    </div>
  );
}
