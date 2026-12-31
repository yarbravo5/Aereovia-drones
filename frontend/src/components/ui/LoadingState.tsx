import { Loader2 } from "lucide-react";

interface LoadingStateProps {
  title: string;
  subtitle?: string;
}

/**
 * Shared first-load block: spinner + message in the dashed-panel style
 * used across the API-driven screens.
 */
export function LoadingState({ title, subtitle }: LoadingStateProps) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-surface/50 py-16 text-center">
      <Loader2 size={28} strokeWidth={1.5} className="mx-auto animate-spin text-slate-300" />
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      {subtitle ? <p className="mt-1 text-xs text-ink-soft">{subtitle}</p> : null}
    </div>
  );
}