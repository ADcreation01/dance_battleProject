import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-primary text-primary-foreground button-glow",
  secondary: "border bg-surface-raised text-foreground",
  success: "bg-success text-success-foreground",
  danger: "border-[1.5px] border-danger text-danger",
};

const sizes = {
  md: "h-13 rounded-control px-5 text-[15px]",
  sm: "h-11 rounded-xl px-3.5 text-[13px]",
};

type Style = { variant?: keyof typeof variants; size?: keyof typeof sizes; block?: boolean };

/** Also used on links that look like buttons. */
export function buttonClass({ variant = "primary", size = "md", block }: Style = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 font-semibold transition-transform",
    "duration-100 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35",
    variants[variant],
    sizes[size],
    block && "w-full",
  );
}

export function Button({
  variant,
  size,
  block,
  className,
  type = "button",
  ...props
}: Style & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(buttonClass({ variant, size, block }), className)}
      {...props}
    />
  );
}
