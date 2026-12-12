import { cn } from "@/lib/utils";

/** Sticks to the bottom of the screen where the thumb is: a price, or a hint, and the main action. */
export function ActionBar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "bg-background/95 sticky bottom-0 z-20 -mx-4.5 mt-5 flex items-center gap-4 rounded-t-3xl border-t px-4.5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur",
        className,
      )}
    >
      {children}
    </div>
  );
}
