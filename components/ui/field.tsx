import { useId } from "react";
import { cn } from "@/lib/utils";

type Common = { label: string; error?: string };

// 16px text stops iOS zooming into the field.
// The frame shows focus with its border, so the input needs no outline of its own.
const control = "text-foreground h-full w-full bg-transparent text-base outline-none";

function Frame({
  id,
  label,
  error,
  tall,
  children,
}: Common & { id: string; tall?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-muted mb-1.5 block text-xs font-medium">
        {label}
      </label>
      <div
        className={cn(
          "rounded-control bg-surface-raised text-muted focus-within:bg-surface flex items-center gap-2.5 border-[1.5px] px-4",
          tall ? "py-3" : "h-14",
          // One border colour at a time, so the error colour is never overridden.
          error ? "border-danger" : "focus-within:border-primary border-transparent",
        )}
      >
        {children}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-danger mt-1.5 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

const describe = (id: string, error?: string) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : undefined,
});

/** Labelled input with room for an icon or prefix and an error that says what to do. */
export function Field({
  label,
  icon,
  error,
  className,
  ...props
}: Common & { icon?: React.ReactNode } & React.ComponentProps<"input">) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error}>
      {icon}
      <input {...describe(id, error)} className={cn(control, className)} {...props} />
    </Frame>
  );
}

export function SelectField({
  label,
  error,
  className,
  ...props
}: Common & React.ComponentProps<"select">) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error}>
      <select
        {...describe(id, error)}
        className={cn(control, "bg-surface-raised", className)}
        {...props}
      />
    </Frame>
  );
}

export function TextAreaField({
  label,
  error,
  className,
  ...props
}: Common & React.ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error} tall>
      <textarea
        {...describe(id, error)}
        rows={3}
        className={cn(control, "resize-y", className)}
        {...props}
      />
    </Frame>
  );
}
