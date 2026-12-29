import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

/** Flat panel: hairline border, no shadow, near-sharp corners. */
export function Card({ className = "", children, ...rest }: CardProps) {
  return (
    <div className={`rounded-[4px] border border-line bg-surface ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className = "",
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between gap-4 border-b border-line/60 px-5 py-3.5 ${className}`}>
      <div className="min-w-0">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
          {title}
        </h3>
        {description ? (
          <p className="mt-1 font-mono text-[10px] leading-relaxed text-ink-soft">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function CardContent({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`px-5 py-4 ${className}`}>{children}</div>;
}

export function CardFooter({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`border-t border-line/60 px-5 py-3 ${className}`}>{children}</div>
  );
}