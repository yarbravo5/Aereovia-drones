import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ActivityItem } from "../../types";
import { formatDateTime } from "../../utils/format";

const KIND_ICON = {
  info: { icon: Info, classes: "bg-accent/10 text-accent" },
  success: { icon: CheckCircle2, classes: "bg-success/10 text-success" },
  warning: { icon: AlertTriangle, classes: "bg-warning/10 text-warning" },
  danger: { icon: XCircle, classes: "bg-danger/10 text-danger" },
} as const;

/** Recent operation activity (dashboard widget). */
export function RecentActivityList({ activities }: { activities: ActivityItem[] }) {
  return (
    <ul className="space-y-4">
      {activities.slice(0, 6).map((a) => {
        const conf = KIND_ICON[a.kind];
        return (
          <li key={a.id} className="flex gap-3">
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] ${conf.classes}`}>
              <conf.icon size={15} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">{a.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{a.description}</p>
              <p className="mt-0.5 text-[10px] text-slate-400">{formatDateTime(a.time)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}