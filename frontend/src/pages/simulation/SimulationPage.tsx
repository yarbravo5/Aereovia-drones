import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Layers, Radar, Waypoints } from "lucide-react";
import type { Aircraft, Mission, SupplyRequest } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { DESTINATION_LOCATION, ORIGIN_LOCATION } from "../../mocks/locations";
import { useMissionSimulation } from "../../hooks/useMissionSimulation";
import type { Waypoint } from "../../simulation/MissionSimEngine";
import { formatWeight } from "../../utils/format";
import { ControlTopBar } from "../../components/mission-control/ControlTopBar";
import { MissionInfoPanel } from "../../components/mission-control/MissionInfoPanel";
import { TelemetryPanel } from "../../components/mission-control/TelemetryPanel";
import { PlaybackBar } from "../../components/mission-control/PlaybackBar";
import { SIM_STATE_CONFIG } from "../../components/mission-control/simState";
import { CesiumScene } from "../../components/mission-control/CesiumScene";
import type { CesiumSceneHandle, ImageryKind, SceneStatus } from "../../components/mission-control/CesiumScene";

interface LocationState {
  missionId?: string;
}

/** Fallback cruise speed (km/h) when the aircraft is not in the mock fleet. */
const DEFAULT_CRUISE_SPEED_KMH = 70;
/** Fallback autonomy (minutes) when the aircraft is not in the mock fleet. */
const DEFAULT_BATTERY_MINUTES = 60;

/** Demo route: two verified waypoints (origin/destination). */
const ROUTE: Waypoint[] = [
  { lat: ORIGIN_LOCATION.lat, lng: ORIGIN_LOCATION.lng, name: "Bodega El Tunal" },
  { lat: DESTINATION_LOCATION.lat, lng: DESTINATION_LOCATION.lng, name: "Hospital de Nazareth" },
];

/** Backend connectivity probe: any HTTP response (even 404/405) means online. */
function useBackendStatus(): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    const probe = async () => {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 4000);
        const res = await fetch("/api/v1", { signal: controller.signal });
        window.clearTimeout(timer);
        if (!cancelled) setOnline(res.ok || res.status === 404 || res.status === 405);
      } catch {
        if (!cancelled) setOnline(false);
      }
    };
    void probe();
    const id = window.setInterval(() => void probe(), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);
  return online;
}

const SCENE_STATUS_LABEL: Record<SceneStatus["phase"], string> = {
  loading: "Cargando terreno e im\u00e1genes\u2026",
  ready: "Escena 3D lista",
  imageryFallback: "Capa satelital no disponible \u2014 cartograf\u00eda alternativa activada",
  terrainLimited: "Terreno limitado \u2014 proveedor de elevaci\u00f3n no disponible",
};

export default function SimulationPage() {
  const { missions, aircraft, requests } = useMockData();
  const location = useLocation();
  const state = location.state as LocationState | null;
  const backendOnline = useBackendStatus();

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
  const request: SupplyRequest | null =
    requests.find((r) => r.id === mission?.requestId) ?? null;

  if (!mission) {
    return (
      <div className="mcc-root">
        <p className="mcc-empty">
          {"No hay misiones registradas para simular en la demo. Cre\u00e1 una misi\u00f3n desde la planificaci\u00f3n de rutas."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="mcc-selector items-center gap-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-accent/30 bg-accent/10 text-accent"
          aria-hidden
        >
          <Radar size={16} strokeWidth={1.9} />
        </span>
        <div className="min-w-[240px] flex-1">
          <label
            htmlFor="mcc-mission-select"
            className="mb-1 block font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-soft"
          >
            {'Misi\u00f3n a simular'}
          </label>
          <select
            id="mcc-mission-select"
            className="mcc-select h-10 w-full text-[13px] font-semibold"
            value={missionId}
            onChange={(e) => setMissionId(e.target.value)}
          >
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {`${m.code} \u00b7 ${m.aircraftModel} \u00b7 ${m.routeLabel}`}
              </option>
            ))}
          </select>
        </div>
        <div className="hidden flex-wrap items-center gap-1.5 md:flex">
          <span className="mcc-chip">{`Solicitud ${mission.requestCode}`}</span>
          <span className="mcc-chip">{mission.aircraftModel}</span>
          <span className="mcc-chip">{`Carga ${formatWeight(mission.payloadKg)}`}</span>
        </div>
      </div>

      <MissionControlCenter
        key={mission.id}
        mission={mission}
        aircraft={missionAircraft}
        request={request}
        backendOnline={backendOnline}
      />
    </div>
  );
}

function MissionControlCenter({
  mission,
  aircraft,
  request,
  backendOnline,
}: {
  mission: Mission;
  aircraft: Aircraft | null;
  request: SupplyRequest | null;
  backendOnline: boolean | null;
}) {
  const { setMissionStatus } = useMockData();
  const [follow, setFollow] = useState(false);
  const [imageryKind, setImageryKind] = useState<ImageryKind>("satellite");
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>({ phase: "loading" });
  const sceneRef = useRef<CesiumSceneHandle | null>(null);
  const terrainSamplerRef = useRef<{ sample: (lat: number, lng: number) => number }>({
    sample: () => 0,
  });

  const { engine, snapshot } = useMissionSimulation({
    route: ROUTE,
    cruiseSpeedKmh: aircraft?.cruiseSpeedKmh ?? DEFAULT_CRUISE_SPEED_KMH,
    autonomyMin: aircraft?.autonomyMin ?? DEFAULT_BATTERY_MINUTES,
    payloadKg: mission.payloadKg,
    groundElevationM: (lat, lng) => terrainSamplerRef.current.sample(lat, lng),
    speedScale: 60,
  });

  const stateConfig = SIM_STATE_CONFIG[snapshot.state];
  const completed = snapshot.state === "completed";
  const running = snapshot.state === "running";

  // Arrival is reflected in the existing mission entity (mock context).
  useEffect(() => {
    if (
      snapshot.state === "completed" &&
      (mission.status === "in_progress" || mission.status === "planned")
    ) {
      setMissionStatus(mission.id, "completed");
    }
  }, [snapshot.state, mission.id, mission.status, setMissionStatus]);

  const statusChip =
    sceneStatus.phase === "ready" ? null : (
      <div
        className={`mcc-scene-status ${
          sceneStatus.phase === "loading" ? "mcc-scene-status--loading" : "mcc-scene-status--warn"
        }`}
      >
        {sceneStatus.phase === "loading" ? <span className="mcc-spinner" aria-hidden /> : null}
        {SCENE_STATUS_LABEL[sceneStatus.phase]}
      </div>
    );

  return (
    <div className="mcc-root">
      <ControlTopBar
        missionCode={mission.code}
        simLabel={stateConfig.label}
        simCls={stateConfig.cls}
        backendOnline={backendOnline}
      />


      <div className="grid gap-3 xl:grid-cols-[320px,minmax(0,1fr),340px]">
        <div className="space-y-3">
          <MissionInfoPanel mission={mission} aircraft={aircraft} request={request} />

          <PlaybackBar engine={engine} snapshot={snapshot} />
        </div>

        <div className="mcc-map h-[420px] sm:h-[500px] xl:h-[560px]">
          <CesiumScene
            route={ROUTE}
            aircraftLabel={mission.aircraftModel}
            getSnapshot={() => engine.getSnapshot()}
            subscribe={(listener) => engine.subscribe(listener)}
            running={running}
            follow={follow}
            onReady={() => engine.prepare()}
            onStatus={setSceneStatus}
            terrainSamplerRef={terrainSamplerRef}
            sceneRef={sceneRef}
          />

          <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setFollow((prev) => !prev)}
              aria-pressed={follow}
              className={`mcc-map-btn ${follow ? "mcc-map-btn--active" : ""}`}
            >
              <Radar size={13} aria-hidden />
              {follow ? "Siguiendo aeronave" : "Seguir aeronave"}
            </button>
            <button
              type="button"
              onClick={() => sceneRef.current?.flyToOverview()}
              className="mcc-map-btn"
            >
              <Waypoints size={13} aria-hidden />
              Vista general
            </button>
            <button
              type="button"
              onClick={() => {
                const next = sceneRef.current?.toggleImagery();
                if (next) setImageryKind(next);
              }}
              className="mcc-map-btn"
            >
              <Layers size={13} aria-hidden />
              {imageryKind === "satellite" ? "Sat\u00e9lite" : "Cartogr\u00e1fico"}
            </button>
          </div>

          {statusChip}

          {completed ? (
            <div className="mcc-arrival">
              {'MISI\u00d3N COMPLETADA \u00b7 Llegada simulada al Hospital de Nazareth'}
            </div>
          ) : null}
        </div>

                <TelemetryPanel snapshot={snapshot} />
      </div>


      <p className="mt-2 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
        {'Escenario acad\u00e9mico \u00b7 misiones y telemetr\u00eda simuladas \u00b7 sin autorizaci\u00f3n de vuelo \u00b7 no demuestra viabilidad de operaciones a\u00e9reas reales'}
      </p>
    </div>
  );
}