import { useMemo, useState } from "react";
import type { Aircraft, Mission, RequestStatus } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { DESTINATION_LOCATION, ORIGIN_LOCATION, ROUTE_ID, ROUTE_LABEL } from "../../mocks/locations";
import { haversineKm, formatKm } from "../../utils/geo";
import { canCoverAutonomy, canCarryPayload, estimateFlightMinutes } from "../../utils/simulation";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { MapView } from "../../components/common/MapView";
import { RoutePlanningPanel, MissionPlannedModal } from "../../components/routes/RoutePlanningPanel";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";

const PLANNABLE_STATUSES: RequestStatus[] = ["pending", "approved", "planning"];

export default function RoutePlanningPage() {
  const { requests, aircraft, missions, addMission, setRequestStatus } = useMockData();

  const distanceKm = useMemo(() => haversineKm(ORIGIN_LOCATION, DESTINATION_LOCATION), []);

  const plannableRequests = requests.filter((r) => PLANNABLE_STATUSES.includes(r.status));

  const loadOf = (requestId: string | null): number => {
    const r = requests.find((x) => x.id === requestId);
    return r ? r.items.reduce((acc, it) => acc + it.quantity * it.unitWeightKg, 0) : 0;
  };

  const isCompatible = (a: Aircraft, weight: number): boolean =>
    canCarryPayload(weight, a.payloadKg) &&
    canCoverAutonomy(estimateFlightMinutes(distanceKm, a.cruiseSpeedKmh), a.autonomyMin);

  const [requestId, setRequestId] = useState<string | null>(() => plannableRequests[0]?.id ?? null);
  const [aircraftId, setAircraftId] = useState<string | null>(() => {
    const weight = loadOf(plannableRequests[0]?.id ?? null);
    return aircraft.find((a) => isCompatible(a, weight))?.id ?? null;
  });
  const [plannedMission, setPlannedMission] = useState<Mission | null>(null);

  const selectedAircraft = aircraft.find((a) => a.id === aircraftId) ?? null;

  const handleSelectRequest = (id: string) => {
    setRequestId(id);
    const weight = loadOf(id);
    const current = aircraft.find((a) => a.id === aircraftId);
    if (!current || !isCompatible(current, weight)) {
      const next = aircraft.find((a) => isCompatible(a, weight));
      setAircraftId(next?.id ?? null);
    }
  };

  const handlePlanMission = () => {
    const request = requests.find((r) => r.id === requestId);
    if (!request || !selectedAircraft) return;
    const flightMin = estimateFlightMinutes(distanceKm, selectedAircraft.cruiseSpeedKmh);
    const mission: Mission = {
      id: `mis-${Date.now()}`,
      code: `MIS-2026-${String(111 + missions.length)}`,
      requestId: request.id,
      requestCode: request.code,
      aircraftId: selectedAircraft.id,
      aircraftModel: selectedAircraft.model,
      routeId: ROUTE_ID,
      routeLabel: ROUTE_LABEL,
      createdAt: new Date().toISOString(),
      status: "planned",
      distanceKm: Number(distanceKm.toFixed(1)),
      durationMin: Math.round(flightMin),
      payloadKg: Number(loadOf(request.id).toFixed(2)),
    };
    addMission(mission);
    if (request.status === "pending") {
      setRequestStatus(request.id, "planning");
    }
    setPlannedMission(mission);
  };

  return (
    <div>
      <PageHeader
        title={"Planificaci\u00f3n de rutas"}
        description={"Configuraci\u00f3n del escenario El Tunal \u2192 Hospital de Nazareth con estimaciones de la demo."}
      />

      <DemoBanner>
        {
          "La l\u00ednea dibujada es una ruta geom\u00e9trica de demostraci\u00f3n (tramo recto entre los puntos). NO representa una ruta a\u00e9rea autorizada ni corredores de vuelo reales. El origen (bodega del Hospital El Tunal) es un escenario propuesto."
        }
      </DemoBanner>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr,minmax(0,420px)]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Mapa del escenario"
            description={`${ORIGIN_LOCATION.shortName} \u2192 ${DESTINATION_LOCATION.shortName} \u00b7 ${formatKm(distanceKm)}`}
          />
          <div className="h-[420px] w-full sm:h-[520px] lg:h-[640px]">
            <MapView origin={ORIGIN_LOCATION} destination={DESTINATION_LOCATION} interactive />
          </div>
        </Card>

        <RoutePlanningPanel
          selectedRequestId={requestId}
          onSelectRequest={handleSelectRequest}
          selectedAircraft={selectedAircraft}
          onSelectAircraft={(a) => setAircraftId(a.id)}
          onPlanMission={handlePlanMission}
          distanceKm={distanceKm}
        />
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Puntos del escenario"
          description="Coordenadas verificadas y configurables"
        />
        <CardContent className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <div>
            <p className="font-mono text-[9px] font-medium uppercase tracking-[0.1em]">
              <span className="text-ink-soft">Origen</span>
              <span className="text-warning">{" \u00b7 propuesto"}</span>
            </p>
            <p className="mt-1.5 text-xs font-semibold leading-snug text-ink">
              {ORIGIN_LOCATION.name}
            </p>
            <p className="mt-1.5 inline-block rounded-[3px] border border-line/70 bg-canvas/60 px-2 py-0.5 font-mono text-[10px] text-accent">
              {ORIGIN_LOCATION.lat.toFixed(5)}, {ORIGIN_LOCATION.lng.toFixed(5)}
            </p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-ink-soft">
              {ORIGIN_LOCATION.source}
            </p>
          </div>

          <div>
            <p className="font-mono text-[9px] font-medium uppercase tracking-[0.1em]">
              <span className="text-ink-soft">Destino</span>
              <span className="text-success">{" \u00b7 verificado"}</span>
            </p>
            <p className="mt-1.5 text-xs font-semibold leading-snug text-ink">
              {DESTINATION_LOCATION.name}
            </p>
            <p className="mt-1.5 inline-block rounded-[3px] border border-line/70 bg-canvas/60 px-2 py-0.5 font-mono text-[10px] text-accent">
              {DESTINATION_LOCATION.lat.toFixed(5)}, {DESTINATION_LOCATION.lng.toFixed(5)}
            </p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-ink-soft">
              {DESTINATION_LOCATION.source}
            </p>
          </div>
        </CardContent>
      </Card>

      <MissionPlannedModal mission={plannedMission} onClose={() => setPlannedMission(null)} />
    </div>
  );
}