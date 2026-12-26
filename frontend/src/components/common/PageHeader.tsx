import type { ReactNode } from "react";
import { Info } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-primary">{title}</h1>
        <div className="mt-2 h-[2px] w-12 bg-accent" aria-hidden />
        {description ? (
          <p className="mt-2.5 max-w-2xl text-xs leading-relaxed text-ink-soft">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Amber left-border banner used to mark demo-only behaviour across screens. */
export function DemoBanner({ children }: { children: ReactNode }) {
  return (
    <div className="mb-5 flex items-start gap-3 border-l-2 border-warning bg-warning/[0.06] px-4 py-3 text-[11px] leading-relaxed text-ink-soft">
      <Info size={14} className="mt-0.5 shrink-0 text-warning" />
      <p>{children}</p>
    </div>
  );
}