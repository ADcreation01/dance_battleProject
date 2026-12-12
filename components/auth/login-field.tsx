import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * The login screen's input: a filled, rounded box with the label inside it. Same behaviour as
 * `Field` (a real label, the error read out and linked with aria-describedby); only the look differs.
 */
export function LoginField({
  label,
  icon,
  error,
  className,
  ...props
}: { label: string; icon?: React.ReactNode; error?: string } & React.ComponentProps<"input">) {
  const id = useId();
  return (
    <div>
      <div
        className={cn(
          "rounded-2xl bg-surface-raised focus-within:bg-surface flex min-h-16 items-center gap-3 border-[1.5px] px-4 transition-colors",
          // One border colour at a time, so the error colour is never overridden.
          error ? "border-danger" : "focus-within:border-primary border-transparent",
        )}
      >
        {icon && <span className="text-muted shrink-0">{icon}</span>}
        <span className="flex min-w-0 flex-1 flex-col py-2">
          <label
            htmlFor={id}
            className="text-muted text-[11px] leading-4 font-semibold tracking-wide"
          >
            {label}
          </label>
          <input
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(
              "text-foreground placeholder:text-muted/60 w-full bg-transparent text-base leading-6 outline-none",
              className,
            )}
            {...props}
          />
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-danger mt-2 px-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
