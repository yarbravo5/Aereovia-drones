import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

const FIELD_BASE =
  "h-9 w-full rounded-[2px] border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-slate-400 outline-none transition-colors focus:border-accent disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-soft";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-soft">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[10px] text-ink-soft">{hint}</span> : null}
    </label>
  );
}

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${FIELD_BASE} ${className}`} {...rest} />;
}

export function Select({
  className = "",
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${FIELD_BASE} cursor-pointer ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`${FIELD_BASE} h-auto min-h-[72px] py-2 leading-relaxed ${className}`}
      {...rest}
    />
  );
}