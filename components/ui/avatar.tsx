import { cn } from "@/lib/utils";

const rings = {
  a: "border-side-a",
  b: "border-side-b",
  gold: "border-gold",
  none: "border-border",
};
const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-[15px]",
  lg: "size-14 text-xl",
  xl: "size-20 text-3xl",
  "2xl": "size-28 text-5xl lg:size-36 lg:text-6xl",
};

/** Two letters: from two words, or the first two of a single name. */
export function initials(name: string) {
  const words = name.replace(/^B-(boy|girl)\s+/i, "").split(/\s+/);
  const letters = words.length > 1 ? words[0]![0]! + words[1]![0]! : words[0]!.slice(0, 2);
  return letters.toUpperCase();
}

/** The photo in a ring, or the initials when there is none. The name is read out by nearby text. */
export function Avatar({
  name,
  ring = "a",
  size = "md",
  src,
}: {
  name: string;
  ring?: keyof typeof rings;
  size?: keyof typeof sizes;
  src?: string | null;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "display-name bg-primary-deep text-foreground grid shrink-0 place-items-center overflow-hidden rounded-full border-2",
        rings[ring],
        sizes[size],
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small photo from our own storage
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
