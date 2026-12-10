import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex min-h-11 items-center gap-2.5">
      <span
        aria-hidden
        className="display-name bg-primary text-primary-foreground button-glow grid size-8 place-items-center rounded-[10px] text-sm"
      >
        BK
      </span>
      <span className="display-name text-lg tracking-wide">Battlekrew</span>
    </Link>
  );
}
