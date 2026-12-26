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
    <div className="rounded-[3px] bg-canvas p-3">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-ink-soft">
        <Icon size={12} />
        {label}
      </div>
      <p className="mt-1 text-sm font-bold text-ink">{value}</p>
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

  return (
    <Card>
      <CardHeader
        title="Telemetría simulada"
        description="Valores ficticios interpolados — no son datos de vuelo reales"
        action={<Badge tone={statusConfig.tone} dot>{statusConfig.label}</Badge>}
      />
      <CardContent className="space-y-4">
        <ProgressBar value={progress * 100} label="Progreso de la misión" showValue tone="accent" />

        <div className="grid grid-cols-2 gap-2">
          <Metric icon={MapPin} label="Recorrido" value={formatKm(distanceTraveledKm)} />
          <Metric icon={MapPin} label="Restante" value={formatKm(distanceRemainingKm)} />
          <Metric icon={Gauge} label="Velocidad estimada" value={`${Math.round(cruiseSpeedKmh)} km/h`} />
          <Metric icon={Timer} label="Tiempo simulado" value={formatClock(elapsedSimSec)} />
          <Metric icon={Clock} label="Tiempo restante (sim.)" value={formatClock(remainingSimSec)} />
          <Metric icon={MapPin} label="Ruta total" value={formatKm(totalDistanceKm)} />
          <Metric icon={Signal} label="Señal del enlace" value={`${Math.round(signalPct)} %`} />
        </div>

        <div className="rounded-[3px] border border-line p-3">
          <ProgressBar
            value={batteryPct}
            label="Batería estimada"
            showValue
            tone={toneFromBattery(batteryPct)}
          />
          <p className="mt-1.5 text-[10px] text-ink-soft">
            Descarga lineal sobre la autonomía nominal · duración estimada{" "}
            {formatDuration(totalSimSec / 60)} · carga {formatWeight(payloadKg)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export { SIM_STATUS_CONFIG };