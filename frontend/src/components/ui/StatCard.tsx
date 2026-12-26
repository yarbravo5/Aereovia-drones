import type { LucideIcon } from "lucide-react";
import { Card } from "./Card";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  tone?: "accent" | "success" | "warning" | "danger" | "primary";
}

const TONE_BOX: Record<string, string> = {
  accent: "border-accent/30 text-accent",
  success: "border-success/30 text-success",
  warning: "border-warning/30 text-warning",
  danger: "border-danger/30 text-danger",
  primary: "border-primary/30 text-primary",
};

const TONE_TICK: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  primary: "bg-primary",
};

/** KPI tile: mono numeric display with signature color tick at the bottom. */
export function StatCard({ icon: Icon, label, value, hint, tone = "accent" }: StatCardProps) {
  return (
    <Card className="relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-soft">
            {label}
          </p>
          <p className="mt-2.5 font-mono text-[28px] font-semibold leading-none tracking-tight text-ink">
            {value}
          </p>
          {hint ? <p className="mt-2.5 truncate text-[11px] text-ink-soft">{hint}</p> : null}
        </div>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border ${TONE_BOX[tone]}`}
        >
          <Icon size={14} strokeWidth={2} />
        </div>
      </div>
      <div className={`absolute bottom-0 left-5 h-[2px] w-10 ${TONE_TICK[tone]}`} aria-hidden />
    </Card>
  );
}