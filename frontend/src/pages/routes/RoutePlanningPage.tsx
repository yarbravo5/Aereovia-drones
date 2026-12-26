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
        title="Planificación de rutas"
        description="Configuración del escenario El Tunal → Hospital de Nazareth con estimaciones de la demo."
      />

      <DemoBanner>
        La línea dibujada es una ruta geométrica de demostración (tramo recto entre los
        puntos). NO representa una ruta aérea autorizada ni corredores de vuelo reales.
        El origen (bodega del Hospital El Tunal) es un escenario propuesto.
      </DemoBanner>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,380px),1fr]">
        <RoutePlanningPanel
          selectedRequestId={requestId}
          onSelectRequest={handleSelectRequest}
          selectedAircraft={selectedAircraft}
          onSelectAircraft={(a) => setAircraftId(a.id)}
          onPlanMission={handlePlanMission}
          distanceKm={distanceKm}
        />

        <div className="space-y-4">
          <Card className="overflow-hidden">
            <CardHeader
              title="Mapa del escenario"
              description={`${ORIGIN_LOCATION.shortName} → ${DESTINATION_LOCATION.shortName} · ${formatKm(distanceKm)}`}
            />
            <div className="h-[420px] w-full sm:h-[480px]">
              <MapView origin={ORIGIN_LOCATION} destination={DESTINATION_LOCATION} interactive />
            </div>
          </Card>

          <Card>
            <CardHeader title="Puntos del escenario" description="Coordenadas verificadas y configurables" />
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-[3px] border border-line p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-soft">Origen (propuesto)</p>
                <p className="mt-1 text-xs font-semibold text-ink">{ORIGIN_LOCATION.name}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">{ORIGIN_LOCATION.source}</p>
                <p className="mt-2 font-mono text-[11px] text-accent">
                  {ORIGIN_LOCATION.lat.toFixed(5)}, {ORIGIN_LOCATION.lng.toFixed(5)}
                </p>
              </div>
              <div className="rounded-[3px] border border-line p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-soft">Destino</p>
                <p className="mt-1 text-xs font-semibold text-ink">{DESTINATION_LOCATION.name}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">{DESTINATION_LOCATION.source}</p>
                <p className="mt-2 font-mono text-[11px] text-accent">
                  {DESTINATION_LOCATION.lat.toFixed(5)}, {DESTINATION_LOCATION.lng.toFixed(5)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <MissionPlannedModal mission={plannedMission} onClose={() => setPlannedMission(null)} />
    </div>
  );
}