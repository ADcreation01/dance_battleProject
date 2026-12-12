import type { Metadata } from "next";

export const metadata: Metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main className="stage-glow flex min-h-dvh flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="display-title text-5xl">You&apos;re offline</h1>
      <p className="text-muted max-w-72">
        This page needs a connection. Check your mobile data or Wi-Fi, then try again.
      </p>
      {/* A plain link reloads from the network and works even if scripts did not load. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/"
        className="bg-primary text-primary-foreground button-glow flex h-14 items-center rounded-full px-8 font-semibold"
      >
        Try again
      </a>
    </main>
  );
}
