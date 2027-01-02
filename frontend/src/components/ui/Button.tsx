import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "icon";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "border border-accent bg-accent text-accent-contrast hover:bg-accent/85",
  secondary: "border border-primary bg-primary text-white hover:bg-primary-soft",
  outline:
    "border border-line bg-surface text-ink hover:border-accent hover:text-accent",
  ghost: "border border-transparent text-ink-soft hover:border-line hover:bg-line-soft hover:text-ink",
  danger: "border border-danger bg-danger text-danger-contrast hover:bg-danger/85",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 px-3 text-[11px] gap-1.5",
  md: "h-9 px-4 text-[11px] gap-2",
  icon: "h-8 w-8 text-[11px]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-[2px] font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}