import { cn } from "@/lib/utils";

const arts = { primary: "art-primary", secondary: "art-secondary", gold: "art-gold" };

/** Gradient art with a large faded name behind the content. */
export function PosterArt({
  art,
  ghost,
  className,
  children,
}: {
  art: keyof typeof arts;
  ghost?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("relative flex flex-col justify-end overflow-hidden", arts[art], className)}>
      {ghost && (
        <span
          aria-hidden
          className="display-title text-foreground/6 pointer-events-none absolute top-2 -right-3 text-8xl whitespace-nowrap select-none lg:text-9xl"
        >
          {ghost}
        </span>
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
