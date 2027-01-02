import type { ReactNode } from "react";
import type { BadgeTone, StatusConfig } from "../../utils/statusMaps";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-line text-ink-soft",
  info: "border-blue-300 text-blue-700",
  accent: "border-accent bg-accent text-accent-contrast",
  success: "border-emerald-300 text-emerald-600",
  warning: "border-amber-300 text-amber-700",
  danger: "border-red-300 text-red-600",
  violet: "border-violet-300 text-violet-700",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-400",
  info: "bg-blue-500",
  accent: "bg-surface",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  violet: "bg-violet-500",
};

interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

/** Outline chip: transparent background, colored hairline and text. */
export function Badge({ tone = "neutral", dot = false, children, className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[3px] border bg-surface px-2 py-[3px] font-mono text-[10px] font-medium uppercase tracking-[0.06em] ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot ? <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`} aria-hidden /> : null}
      {children}
    </span>
  );
}

/** Badge driven by a status configuration (utils/statusMaps). */
export function StatusBadge({ config, dot = true }: { config: StatusConfig; dot?: boolean }) {
  return (
    <Badge tone={config.tone} dot={dot}>
      {config.label}
    </Badge>
  );
}