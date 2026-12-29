import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Activity, Hospital, Plane, Warehouse } from "lucide-react";
import type { Aircraft, Mission } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { DESTINATION_LOCATION, ORIGIN_LOCATION } from "../../mocks/locations";
import { useSimulation } from "../../hooks/useSimulation";
import type { SimulationStatus } from "../../hooks/useSimulation";
import { formatClock, formatWeight } from "../../utils/format";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { MapView } from "../../components/common/MapView";
import { TelemetryPanel, SIM_STATUS_CONFIG } from "../../components/simulation/TelemetryPanel";
import { SimulationControls } from "../../components/simulation/SimulationControls";
import { Badge } from "../../components/ui/Badge";
import { Card, CardHeader } from "../../components/ui/Card";
import { Select } from "../../components/ui/Input";

interface LocationState {
  missionId?: string;
}

/** Fallback cruise speed (km/h) when the mission's aircraft is not in the mock fleet. */
const DEFAULT_CRUISE_SPEED_KMH = 70;
/** Fallback battery autonomy (minutes) when the mission's aircraft is not in the mock fleet. */
const DEFAULT_BATTERY_MINUTES = 60;

function FlightStrip({
  status,
  progress,
  remainingSimSec,
  aircraftModel,
}: {
  status: SimulationStatus;
  progress: number;
  remainingSimSec: number;
  aircraftModel: string;
}) {
  const pct = Math.min(100, Math.max(0, progress * 100));
  const planePos = Math.min(97, Math.max(3, pct));
  const running = status === "running";
  const statusConfig = SIM_STATUS_CONFIG[status];

  return (
    <section className="av-card-enter mb-4 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
          Vuelo simulado · {aircraftModel}
        </p>
        <span className="flex items-center gap-2">
          <span className="rounded-[3px] border border-line bg-surface px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-soft">
            60×
          </span>
          <Badge tone={statusConfig.tone} dot>{statusConfig.label}</Badge>
        </span>
      </div>

      <div className="px-5 py-6">
        <div className="flex items-center gap-3 sm:gap-5">
          <div className="flex shrink-0 items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-canvas text-primary">
              <Warehouse size={20} strokeWidth={1.8} />
            </span>
            <div className="hidden sm:block">
              <p className="text-[12.5px] font-semibold leading-tight text-ink">Bodega El Tunal</p>
              <p className="mt-0.5 text-[10px] text-ink-soft">Origen · Tunjuelito (propuesto)</p>
            </div>
          </div>

          <div className="relative h-8 min-w-8 flex-1">
            <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-line" />
            <div
              className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-success transition-[width] duration-700 ease-linear"
              style={{ width: `${pct}%` }}
            />
            <span
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-700 ease-linear"
              style={{ left: `${planePos}%` }}
            >
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-md">
                {running ? (
                  <span className="absolute inset-0 motion-safe:animate-ping rounded-full bg-primary/25" aria-hidden />
                ) : null}
                <Plane size={15} className="relative rotate-90" />
              </span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[12.5px] font-semibold leading-tight text-ink">Hospital de Nazareth</p>
              <p className="mt-0.5 text-[10px] text-ink-soft">Destino · Vereda Nazareth, Sumapaz</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-canvas text-danger">
              <Hospital size={20} strokeWidth={1.8} />
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft">
          <span>{Math.round(pct)}% del trayecto</span>
          <span>
            {status === "finished"
              ? pct >= 99.5
                ? "Trayecto completado"
                : `Finalizada · ${Math.round(pct)}% del trayecto`
              : `faltan ${formatClock(remainingSimSec)} (sim.)`}
          </span>
        </div>
      </div>
    </section>
  );
}

export default function SimulationPage() {
  const { missions, aircraft } = useMockData();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [missionId, setMissionId] = useState<string>(
    () =>
      state?.missionId ??
      missions.find((m) => m.status === "in_progress")?.id ??
      missions.find((m) => m.status === "planned")?.id ??
      missions[0]?.id ??
      "",
  );

  const mission = missions.find((m) => m.id === missionId) ?? null;
  const missionAircraft: Aircraft | null =
    aircraft.find((a) => a.id === mission?.aircraftId) ?? null;

  const metaChip = (text: string) => (
    <span className="rounded-md border border-line bg-canvas px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink">
      {text}
    </span>
  );

  return (
    <div>
      <PageHeader
        title="Simulación de misión"
        description="Monitoreo del desplazamiento simulado de la aeronave hacia el Hospital de Nazareth."
      />

      <DemoBanner>
        <strong>Simulación demostrativa:</strong> la telemetría es ficticia, generada por
        interpolación sobre la ruta geométrica con escala de tiempo acelerada (60×). No
        existe conexión con drones físicos, controladores de vuelo ni sistemas reales de
        navegación.
      </DemoBanner>

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[240px] flex-1">
            <label className="mb-1.5 block font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft">
              Misión a simular
            </label>
            <Select value={missionId} onChange={(e) => setMissionId(e.target.value)}>
              {missions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} · {m.aircraftModel} · {m.routeLabel}
                </option>
              ))}
            </Select>
          </div>
          {mission ? (
            <div className="flex flex-wrap gap-2">
              {metaChip(`Solicitud ${mission.requestCode}`)}
              {metaChip(mission.aircraftModel)}
              {metaChip(`Carga ${formatWeight(mission.payloadKg)}`)}
            </div>
          ) : null}
        </div>
      </Card>

      {mission ? (
        <MissionSimulator key={mission.id} mission={mission} aircraft={missionAircraft} />
      ) : (
        <Card>
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <Activity size={22} className="text-ink-soft" />
            <p className="text-sm text-ink-soft">
              No hay misiones registradas para simular en la demo.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}

function MissionSimulator({ mission, aircraft }: { mission: Mission; aircraft: Aircraft | null }) {
  const sim = useSimulation({
    origin: ORIGIN_LOCATION,
    destination: DESTINATION_LOCATION,
    distanceKm: mission.distanceKm,
    cruiseSpeedKmh: aircraft?.cruiseSpeedKmh ?? DEFAULT_CRUISE_SPEED_KMH,
    autonomyMin: aircraft?.autonomyMin ?? DEFAULT_BATTERY_MINUTES,
  });

  const aircraftVisible = sim.status !== "idle";
  const remainingSimSec = Math.max(0, sim.totalSimSec - sim.elapsedSimSec);

  return (
    <div>
      <FlightStrip
        status={sim.status}
        progress={sim.progress}
        remainingSimSec={remainingSimSec}
        aircraftModel={mission.aircraftModel}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,380px),1fr] lg:items-start">
        <div className="space-y-4">
          <TelemetryPanel
            status={sim.status}
            progress={sim.progress}
            distanceTraveledKm={sim.distanceTraveledKm}
            distanceRemainingKm={sim.distanceRemainingKm}
            totalDistanceKm={mission.distanceKm}
            cruiseSpeedKmh={aircraft?.cruiseSpeedKmh ?? DEFAULT_CRUISE_SPEED_KMH}
            elapsedSimSec={sim.elapsedSimSec}
            totalSimSec={sim.totalSimSec}
            batteryPct={sim.batteryPct}
            signalPct={sim.signalPct}
            payloadKg={mission.payloadKg}
          />
          <SimulationControls
            status={sim.status}
            onStart={sim.start}
            onPause={sim.pause}
            onResume={sim.resume}
            onFinish={sim.finish}
            onReset={sim.reset}
          />
        </div>

        <Card className="overflow-hidden">
          <CardHeader
            title="Monitoreo en mapa"
            description={`${ORIGIN_LOCATION.shortName} → ${DESTINATION_LOCATION.shortName}`}
            action={
              sim.status === "finished" ? (
                <span className="rounded-[3px] border border-emerald-300 bg-surface px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-emerald-700">
                  Misión finalizada (demo)
                </span>
              ) : null
            }
          />
          <div className="h-[28rem] w-full sm:h-[32rem]">
            <MapView
              origin={ORIGIN_LOCATION}
              destination={DESTINATION_LOCATION}
              aircraftPosition={aircraftVisible ? sim.position : null}
              aircraftLabel={mission.aircraftModel}
              aircraftTelemetry={
                aircraftVisible && aircraft
                  ? {
                      batteryPct: sim.batteryPct,
                      signalPct: sim.signalPct,
                      speedKmh: aircraft.cruiseSpeedKmh,
                    }
                  : null
              }
              traveledTo={aircraftVisible ? sim.position : null}
              interactive
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
