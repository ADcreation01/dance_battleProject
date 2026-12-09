import Link from "next/link";

export default function NotFound() {
  return (
    <main className="stage-glow flex min-h-dvh flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="display-title text-5xl">Page not found</h1>
      <p className="text-muted">Check the link, or start again from the home page.</p>
      <Link
        href="/"
        className="rounded-control bg-primary text-primary-foreground flex h-13 items-center px-6 font-semibold"
      >
        Go to home
      </Link>
    </main>
  );
}
