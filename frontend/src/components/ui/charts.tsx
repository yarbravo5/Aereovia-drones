/**
 * Lightweight dependency-free charts for the prototype.
 * Flat minimal style: hairlines, mono labels, square bars.
 */

interface BarDatum {
  label: string;
  value: number;
  tone?: "accent" | "success" | "warning" | "danger" | "violet" | "info" | "neutral";
}

const TONE_BG: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  violet: "bg-violet-500",
  info: "bg-blue-500",
  neutral: "bg-slate-400",
};

const TONE_FILL: Record<string, string> = {
  accent: "#2563eb",
  success: "#16a34a",
  warning: "#f59e0b",
  danger: "#dc2626",
  violet: "#8b5cf6",
  info: "#3b82f6",
  neutral: "#94a3b8",
};

/** Horizontal labelled bars (used for requests by status). */
export function HBarList({ data, unit = "" }: { data: BarDatum[]; unit?: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-medium text-ink">{d.label}</span>
            <span className="font-mono text-[10px] text-ink-soft">
              {d.value}
              {unit}
            </span>
          </div>
          <div className="h-[6px] w-full rounded-[1px] bg-line-soft">
            <div
              className={`h-full rounded-[1px] ${TONE_BG[d.tone ?? "accent"]}`}
              style={{ width: `${Math.max(3, (d.value / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Vertical bar chart (used for missions per month). */
export function VBarChart({
  data,
  height = 140,
  unit = "",
}: {
  data: BarDatum[];
  height?: number;
  unit?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div>
      <div className="flex items-end gap-2" style={{ height }}>
        {data.map((d) => (
          <div
            key={d.label}
            className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
            title={`${d.label}: ${d.value}${unit}`}
          >
            <span className="font-mono text-[10px] font-semibold text-ink-soft">{d.value}</span>
            <div
              className={`w-full max-w-[34px] rounded-[1px] transition-opacity ${TONE_BG[d.tone ?? "accent"]} opacity-90 group-hover:opacity-100`}
              style={{ height: `${Math.max(4, (d.value / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 border-t border-line pt-2">
        {data.map((d) => (
          <div
            key={d.label}
            className="flex-1 truncate text-center font-mono text-[9px] uppercase tracking-[0.08em] text-ink-soft"
          >
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Donut chart with center label and legend. */
export function DonutChart({
  data,
  size = 132,
  centerLabel,
  centerValue,
}: {
  data: BarDatum[];
  size?: number;
  centerLabel?: string;
  centerValue?: string | number;
}) {
  const total = data.reduce((acc, d) => acc + d.value, 0) || 1;
  const radius = size / 2 - 12;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#eef1f5"
          strokeWidth={11}
        />
        {data.map((d) => {
          const fraction = d.value / total;
          const dash = fraction * circumference;
          const el = (
            <circle
              key={d.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={TONE_FILL[d.tone ?? "accent"]}
              strokeWidth={11}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              strokeLinecap="butt"
            />
          );
          offset += dash;
          return el;
        })}
        <text
          x="50%"
          y="47%"
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ fontFamily: "var(--font-mono)", fontSize: 21, fontWeight: 600, fill: "#1e293b" }}
        >
          {centerValue ?? total}
        </text>
        {centerLabel ? (
          <text
            x="50%"
            y="60%"
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ fontFamily: "var(--font-mono)", fontSize: 8, letterSpacing: "0.08em", fill: "#64748b" }}
          >
            {centerLabel.toUpperCase()}
          </text>
        ) : null}
      </svg>
      <ul className="space-y-2">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2 text-[11px]">
            <span
              className="h-2 w-2 shrink-0 rounded-[1px]"
              style={{ backgroundColor: TONE_FILL[d.tone ?? "accent"] }}
            />
            <span className="text-ink">{d.label}</span>
            <span className="ml-auto pl-3 font-mono text-[10px] font-semibold text-ink-soft">
              {d.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}