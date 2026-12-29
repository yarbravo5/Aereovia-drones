import { Clock, Gauge, MapPin, Signal, Timer } from "lucide-react";
import type { SimulationStatus } from "../../hooks/useSimulation";
import { formatClock, formatDuration, formatWeight } from "../../utils/format";
import { formatKm } from "../../utils/geo";
import { Badge } from "../ui/Badge";
import type { BadgeTone } from "../../utils/statusMaps";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { ProgressBar, toneFromBattery } from "../ui/ProgressBar";

const SIM_STATUS_CONFIG: Record<SimulationStatus, { label: string; tone: BadgeTone }> = {
  idle: { label: "Lista para iniciar", tone: "neutral" },
  running: { label: "En curso (simulada)", tone: "accent" },
  paused: { label: "Pausada", tone: "warning" },
  finished: { label: "Finalizada", tone: "success" },
};

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Gauge;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-surface p-3">
      <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft">
        <Icon size={11} className="shrink-0" />
        {label}
      </p>
      <p className="mt-1.5 font-mono text-base font-bold leading-none text-ink">{value}</p>
    </div>
  );
}

interface TelemetryPanelProps {
  status: SimulationStatus;
  progress: number;
  distanceTraveledKm: number;
  distanceRemainingKm: number;
  totalDistanceKm: number;
  cruiseSpeedKmh: number;
  elapsedSimSec: number;
  totalSimSec: number;
  batteryPct: number;
  signalPct: number;
  payloadKg: number;
}

/** Fictional telemetry panel for the mission simulation (demo only). */
export function TelemetryPanel({
  status,
  progress,
  distanceTraveledKm,
  distanceRemainingKm,
  totalDistanceKm,
  cruiseSpeedKmh,
  elapsedSimSec,
  totalSimSec,
  batteryPct,
  signalPct,
  payloadKg,
}: TelemetryPanelProps) {
  const statusConfig = SIM_STATUS_CONFIG[status];
  const remainingSimSec = Math.max(0, totalSimSec - elapsedSimSec);
  const pct = Math.round(progress * 100);

  return (
    <Card>
      <CardHeader
        title="Telemetría simulada"
        description="Valores ficticios interpolados — no son datos de vuelo reales"
        action={<Badge tone={statusConfig.tone} dot>{statusConfig.label}</Badge>}
      />
      <CardContent className="space-y-4">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft">
              Progreso de la misión
            </p>
            <p className="font-mono text-2xl font-bold leading-none text-ink">
              {pct}
              <span className="ml-0.5 font-mono text-xs font-normal text-ink-soft">%</span>
            </p>
          </div>
          <div className="mt-2">
            <ProgressBar value={pct} tone="accent" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
          <Metric icon={MapPin} label="Recorrido" value={formatKm(distanceTraveledKm)} />
          <Metric icon={MapPin} label="Restante" value={formatKm(distanceRemainingKm)} />
          <Metric icon={Gauge} label="Velocidad" value={`${Math.round(cruiseSpeedKmh)} km/h`} />
          <Metric icon={Timer} label="Tiempo simulado" value={formatClock(elapsedSimSec)} />
          <Metric icon={Clock} label="Falta (sim.)" value={formatClock(remainingSimSec)} />
          <Metric icon={Signal} label="Señal del enlace" value={`${Math.round(signalPct)} %`} />
        </div>

        <div className="rounded-lg border border-line p-3.5">
          <ProgressBar
            value={batteryPct}
            label="Batería estimada"
            showValue
            tone={toneFromBattery(batteryPct)}
          />
          <p className="mt-2 font-mono text-[9px] uppercase leading-relaxed tracking-[0.08em] text-ink-soft">
            Descarga lineal · duración {formatDuration(totalSimSec / 60)} · carga {formatWeight(payloadKg)} · ruta {formatKm(totalDistanceKm)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export { SIM_STATUS_CONFIG };
