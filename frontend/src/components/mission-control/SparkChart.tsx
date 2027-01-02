interface SparkChartProps {
  label: string;
  unit: string;
  series: number[];
  current: string;
  strokeClass: string;
  /** Fixed value domain [min, max]; auto-computed when omitted. */
  domain?: [number, number];
}

/**
 * Lightweight live sparkline (pure SVG, no chart library): area + line + grid.
 * The series is drawn from the engine telemetry history and updates at the
 * engine's notify rate without React re-render churn.
 */
export function SparkChart({ label, unit, series, current, strokeClass, domain }: SparkChartProps) {
  const W = 100;
  const H = 26;
  const PAD = 2;

  let min = domain?.[0];
  let max = domain?.[1];
  if (min === undefined || max === undefined) {
    const lo = series.length > 0 ? Math.min(...series) : 0;
    const hi = series.length > 0 ? Math.max(...series) : 1;
    const span = hi - lo || Math.max(1, Math.abs(hi) * 0.1);
    min = domain?.[0] ?? lo - span * 0.08;
    max = domain?.[1] ?? hi + span * 0.08;
  }
  const range = max - min || 1;

  const toY = (value: number): number => H - PAD - ((value - min) / range) * (H - PAD * 2);
  const points = series.map((v, i) => {
    const x = series.length > 1 ? (i / (series.length - 1)) * W : 0;
    return `${x.toFixed(2)},${toY(v).toFixed(2)}`;
  });
  const line = points.join(" ");
  const area = points.length > 1 ? `M0,${H} L${line.replace(/ /g, " L")} L${W},${H} Z` : "";

  return (
    <div className="mcc-chart">
      <div className="mb-1 flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft">
        <span>{label}</span>
        <span className={`font-bold tabular-nums ${strokeClass}`}>
          {current}
          <span className="ml-0.5 font-normal text-ink-soft">{unit}</span>
        </span>
      </div>
      <svg viewBox="0 0 100 26" preserveAspectRatio="none" className="block h-[46px] w-full" aria-hidden>
        <line x1="0" y1="7" x2="100" y2="7" stroke="rgba(148,163,184,0.12)" strokeWidth="0.3" />
        <line x1="0" y1="13" x2="100" y2="13" stroke="rgba(148,163,184,0.12)" strokeWidth="0.3" />
        <line x1="0" y1="19" x2="100" y2="19" stroke="rgba(148,163,184,0.12)" strokeWidth="0.3" />
        {points.length > 1 ? (
          <>
            {area ? <path d={area} fill="currentColor" opacity="0.14" /> : null}
            <polyline points={line} fill="none" stroke="currentColor" strokeWidth="0.9" vectorEffect="non-scaling-stroke" />
            <circle
              cx="100"
              cy={toY(series[series.length - 1]).toFixed(2)}
              r="1.4"
              fill="currentColor"
            />
          </>
        ) : (
          <line x1="0" y1="13" x2="100" y2="13" stroke="rgba(148,163,184,0.35)" strokeWidth="0.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
    </div>
  );
}