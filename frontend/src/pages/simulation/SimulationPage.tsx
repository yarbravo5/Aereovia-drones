import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Activity } from "lucide-react";
import type { Aircraft, Mission } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { DESTINATION_LOCATION, ORIGIN_LOCATION } from "../../mocks/locations";
import { useSimulation } from "../../hooks/useSimulation";
import { formatWeight } from "../../utils/format";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { MapView } from "../../components/common/MapView";
import { TelemetryPanel } from "../../components/simulation/TelemetryPanel";
import { SimulationControls } from "../../components/simulation/SimulationControls";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Select } from "../../components/ui/Input";

interface LocationState {
  missionId?: string;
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
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[260px] flex-1">
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">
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
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
              <span className="text-ink-soft">
                Solicitud: <strong className="text-ink">{mission.requestCode}</strong>
              </span>
              <span className="text-ink-soft">
                Aeronave: <strong className="text-ink">{mission.aircraftModel}</strong>
              </span>
              <span className="text-ink-soft">
                Carga: <strong className="text-ink">{formatWeight(mission.payloadKg)}</strong>
              </span>
            </div>
          ) : null}
        </div>
      </Card>

      {mission ? (
        <MissionSimulator key={mission.id} mission={mission} aircraft={missionAircraft} />
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
            <Activity size={22} className="text-ink-soft" />
            <p className="text-sm text-ink-soft">
              No hay misiones registradas para simular en la demo.
            </p>
          </CardContent>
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
    cruiseSpeedKmh: aircraft?.cruiseSpeedKmh ?? 70,
    autonomyMin: aircraft?.autonomyMin ?? 60,
  });

  const aircraftVisible = sim.status !== "idle";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,380px),1fr]">
      <div className="space-y-4">
        <TelemetryPanel
          status={sim.status}
          progress={sim.progress}
          distanceTraveledKm={sim.distanceTraveledKm}
          distanceRemainingKm={sim.distanceRemainingKm}
          totalDistanceKm={mission.distanceKm}
          cruiseSpeedKmh={aircraft?.cruiseSpeedKmh ?? 70}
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
        <div className="h-[420px] w-full sm:h-[520px]">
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
  );
}