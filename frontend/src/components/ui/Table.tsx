import type { ReactNode } from "react";

export function TableWrapper({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-[4px] border border-line bg-surface">
      {children}
    </div>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return <table className="w-full min-w-[620px] text-left text-[13px]">{children}</table>;
}

export function THead({ columns }: { columns: ReactNode[] }) {
  return (
    <thead>
      <tr className="border-b border-line">
        {columns.map((col, i) => (
          <th
            key={i}
            className="px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft"
          >
            {col}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function TR({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <tr
      className={`border-b border-line/50 last:border-0 ${onClick ? "cursor-pointer" : ""} hover:bg-accent/[0.05] hover:shadow-[inset_2px_0_0_0_var(--color-accent)]`}
      onClick={onClick}
    >
      {children}
    </tr>
  );
}

export function TD({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>;
}

export function EmptyRow({ colSpan, message }: { colSpan: number; message: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center font-mono text-[11px] text-ink-soft">
        {message}
      </td>
    </tr>
  );
}