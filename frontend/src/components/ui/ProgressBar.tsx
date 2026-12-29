interface ProgressBarProps {
  /** Value between 0 and 100. */
  value: number;
  tone?: "accent" | "success" | "warning" | "danger";
  size?: "sm" | "md";
  label?: string;
  showValue?: boolean;
}

const TONE_CLASSES: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export function ProgressBar({
  value,
  tone = "accent",
  size = "md",
  label,
  showValue = false,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div>
      {label || showValue ? (
        <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft">
          {label ? <span>{label}</span> : <span />}
          {showValue ? (
            <span className="font-semibold text-ink">{Math.round(clamped)} %</span>
          ) : null}
        </div>
      ) : null}
      <div
        className={`w-full overflow-hidden rounded-[1px] bg-line-soft ${size === "sm" ? "h-[3px]" : "h-[5px]"}`}
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-[1px] transition-[width] duration-200 ${TONE_CLASSES[tone]}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

/** Picks a progress tone from a percentage threshold. */
export function toneFromBattery(pct: number): "success" | "warning" | "danger" {
  if (pct > 50) return "success";
  if (pct > 25) return "warning";
  return "danger";
}