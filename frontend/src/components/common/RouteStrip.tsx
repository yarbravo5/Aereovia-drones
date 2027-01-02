import { MapPin, Plane, Warehouse } from "lucide-react";

/** Route strip tones aligned with the mission status badge palette. */
export type RouteStripTone = "warning" | "accent" | "success" | "danger";

const TONE_TEXT: Record<RouteStripTone, string> = {
  warning: "text-warning",
  accent: "text-accent",
  success: "text-success",
  danger: "text-danger",
};

/** Splits a single-leg "Origen -> Destino" demo label into its two ends. */
export function splitRouteLabel(label: string): { origin: string; destination: string } {
  const parts = label
    .split("\u2192")
    .map((part) => part.trim())
    .filter(Boolean);
  return { origin: parts[0] ?? label, destination: parts[1] ?? "" };
}

interface RouteStripProps {
  label: string;
  tone?: RouteStripTone;
  /** Animates a live-position ping on the flight path (in-flight missions). */
  inFlight?: boolean;
}

/** Compact origin -> destination strip with dashed path, plane marker and tone. */
export function RouteStrip({ label, tone = "accent", inFlight = false }: RouteStripProps) {
  const { origin, destination } = splitRouteLabel(label);

  return (
    <div className="flex items-center gap-3">
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-line bg-canvas text-primary">
          <Warehouse size={13} strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold leading-tight text-ink">{origin}</p>
          <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft">Origen</p>
        </div>
      </div>

      <div className={`relative min-w-8 flex-1 ${TONE_TEXT[tone]}`}>
        <svg className="h-1.5 w-full" preserveAspectRatio="none" viewBox="0 0 100 4" aria-hidden>
          <line
            x1="0"
            y1="2"
            x2="100"
            y2="2"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
        </svg>
        {inFlight ? (
          <span className="absolute right-0 top-1/2 flex h-2 w-2 -translate-y-1/2" aria-hidden>
            <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-accent/50" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
          </span>
        ) : null}
        <span
          className="absolute left-1/2 top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface shadow-sm"
          aria-hidden
        >
          <Plane size={12} strokeWidth={1.9} />
        </span>
      </div>

      {destination ? (
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <div className="min-w-0 text-right">
            <p className="truncate text-[11px] font-semibold leading-tight text-ink">{destination}</p>
            <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft">Destino</p>
          </div>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-line bg-canvas text-accent">
            <MapPin size={13} strokeWidth={1.9} />
          </span>
        </div>
      ) : null}
    </div>
  );
}