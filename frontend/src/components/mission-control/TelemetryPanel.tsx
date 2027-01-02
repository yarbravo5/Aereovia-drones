import type { ReactNode } from "react";
import { Gauge, Mountain, Radar } from "lucide-react";
import type { MissionSimSnapshot } from "../../simulation/MissionSimEngine";
import { formatClock, formatWeight } from "../../utils/format";
import { formatKm } from "../../utils/geo";
import { SparkChart } from "./SparkChart";

interface TelemetryPanelProps {
  snapshot: MissionSimSnapshot;
}

function metric(label: string, value: string, icon: ReactNode) {
  return (
    <div className="mcc-metric">
      <p className="flex items-center gap-1.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
        {icon}
        {label}
      </p>
      <p className="mt-1 font-mono text-[15px] font-bold tabular-nums text-ink">{value}</p>
    </div>
  );
}

function formatMinutes(totalSec: number): string {
  const min = Math.floor(totalSec / 60);
  const sec = Math.round(totalSec % 60);
  return `${min} min ${String(sec).padStart(2, "0")} s`;
}

const CHART_SAMPLES = 220;

/** D. Right panel: live telemetry with charts, driven by the engine snapshot. */
export function TelemetryPanel({ snapshot }: TelemetryPanelProps) {
  const running = snapshot.state === "running";
  const batteryPct = Math.max(0, Math.min(100, snapshot.batteryPct));
  const batteryCls =
    batteryPct > 50
      ? "mcc-bar__fill mcc-bar__fill--ok"
      : batteryPct > 25
        ? "mcc-bar__fill mcc-bar__fill--warn"
        : "mcc-bar__fill mcc-bar__fill--bad";
  const batteryStrokeClass =
    batteryPct > 50 ? "mcc-stroke-ok" : batteryPct > 25 ? "mcc-stroke-warn" : "mcc-stroke-bad";
  const progressPct = Math.round(snapshot.progress * 100);

  const recent = snapshot.history.slice(-CHART_SAMPLES);
  const batterySeries = recent.map((s) => s.batteryPct);
  const altitudeSeries = recent.map((s) => s.altitudeM);
  const signalSeries = recent.map((s) => s.signalPct);

  return (
    <aside className="mcc-panel flex flex-col">
      <div className="mb-3 flex items-center justify-between border-b border-line/50 pb-2">
        <p className="mcc-panel__title mb-0 border-0 pb-0">{"Telemetr\u00eda simulada"}</p>
        <span
          className={`flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] ${
            running ? "text-success" : "text-ink-soft"
          }`}
        >
          {running ? (
            <span className="relative flex h-1.5 w-1.5" aria-hidden>
              <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-success/60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
            </span>
          ) : null}
          {running ? "En vivo" : "En espera"}
        </span>
      </div>

      {/* Batería: gauge + histórico */}
      <div>
        <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft">
          <span>{"Bater\u00eda estimada"}</span>
          <span className="font-bold tabular-nums text-ink">{`${Math.round(batteryPct)} %`}</span>
        </div>
        <div className="mcc-bar" role="progressbar" aria-label={"Bater\u00eda simulada"}>
          <div className={batteryCls} style={{ width: `${batteryPct}%` }} />
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        <SparkChart
          label={"Hist\u00f3rico bater\u00eda"}
          unit="%"
          series={batterySeries}
          current={`${Math.round(batteryPct)}`}
          strokeClass={batteryStrokeClass}
          domain={[0, 100]}
        />
        <SparkChart
          label="Altitud (terreno + AGL)"
          unit="m"
          series={altitudeSeries}
          current={`${Math.round(snapshot.altitudeM)}`}
          strokeClass="mcc-stroke-accent"
        />
        <SparkChart
          label={"Se\u00f1al de enlace"}
          unit="%"
          series={signalSeries}
          current={`${Math.round(snapshot.signalPct)}`}
          strokeClass="mcc-stroke-primary"
          domain={[0, 100]}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {metric("Velocidad", `${Math.round(snapshot.speedKmh)} km/h`, <Gauge size={10} aria-hidden />)}
        {metric("Progreso", `${progressPct} %`, <Radar size={10} aria-hidden />)}
        {metric("Dist. total", formatKm(snapshot.totalDistanceKm), null)}
        {metric("Recorrida", formatKm(snapshot.distanceTraveledKm), null)}
        {metric("Restante", formatKm(snapshot.distanceRemainingKm), null)}
        {metric("Carga", formatWeight(snapshot.payloadKg), <Mountain size={10} aria-hidden />)}
      </div>

      <div className="mt-3 space-y-1.5 border-t border-line/50 pt-3">
        <div className="flex items-center justify-between text-[10.5px]">
          <span className="text-ink-soft">Tiempo transcurrido (sim.)</span>
          <span className="font-mono font-semibold tabular-nums text-ink">
            {formatClock(snapshot.elapsedSimSec)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[10.5px]">
          <span className="text-ink-soft">Tiempo restante (sim.)</span>
          <span className="font-mono font-semibold tabular-nums text-ink">
            {formatClock(snapshot.remainingSimSec)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[10.5px]">
          <span className="text-ink-soft">Vuelo total estimado</span>
          <span className="font-mono font-semibold tabular-nums text-ink">
            {formatMinutes(snapshot.totalSimSec)}
          </span>
        </div>
      </div>

      <p className="mt-3 rounded-[4px] border border-warning/30 bg-warning/10 px-2.5 py-2 font-mono text-[8.5px] leading-relaxed text-warning">
        {"Valores calculados por el motor de simulaci\u00f3n (velocidad de crucero, autonom\u00eda, haversine). Altitud = terreno + 120 m AGL, par\u00e1metro ilustrativo pendiente de configuraci\u00f3n."}
      </p>
    </aside>
  );
}