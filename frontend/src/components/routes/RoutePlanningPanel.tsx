import { CheckCircle2, MapPin, Navigation, Rocket, XCircle } from "lucide-react";
import type { Aircraft, Mission, SupplyRequest } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { DESTINATION_LOCATION } from "../../mocks/locations";
import { formatKm } from "../../utils/geo";
import {
  canCoverAutonomy,
  canCarryPayload,
  estimateBatteryPct,
  estimateEnergyWh,
  estimateFlightMinutes,
} from "../../utils/simulation";
import { AIRCRAFT_TYPE_LABEL } from "../../utils/statusMaps";
import { formatDuration, formatWeight } from "../../utils/format";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Select } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { ProgressBar } from "../ui/ProgressBar";

const PLANNABLE_STATUSES: SupplyRequest["status"][] = ["pending", "approved", "planning"];

interface RoutePlanningPanelProps {
  selectedRequestId: string | null;
  onSelectRequest: (id: string) => void;
  selectedAircraft: Aircraft | null;
  onSelectAircraft: (aircraft: Aircraft) => void;
  onPlanMission: () => void;
  distanceKm: number;
}

/** Left configuration panel: request selection, aircraft and estimates. */
export function RoutePlanningPanel({
  selectedRequestId,
  onSelectRequest,
  selectedAircraft,
  onSelectAircraft,
  onPlanMission,
  distanceKm,
}: RoutePlanningPanelProps) {
  const { requests, aircraft } = useMockData();

  const plannableRequests = requests.filter((r) => PLANNABLE_STATUSES.includes(r.status));
  const selectedRequest =
    plannableRequests.find((r) => r.id === selectedRequestId) ?? plannableRequests[0] ?? null;
  const loadWeight = selectedRequest
    ? selectedRequest.items.reduce((acc, it) => acc + it.quantity * it.unitWeightKg, 0)
    : 0;

  const isCompatible = (a: Aircraft, weight: number) => {
    const flightMin = estimateFlightMinutes(distanceKm, a.cruiseSpeedKmh);
    return canCarryPayload(weight, a.payloadKg) && canCoverAutonomy(flightMin, a.autonomyMin);
  };
  const anyCompatible = aircraft.some((a) => isCompatible(a, loadWeight));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Solicitud a transportar"
          description="Pendientes, aprobadas o en planificación"
        />
        <CardContent>
          {plannableRequests.length > 0 ? (
            <>
              <Select
                value={selectedRequest?.id ?? ""}
                onChange={(e) => onSelectRequest(e.target.value)}
                aria-label="Seleccionar solicitud"
              >
                {plannableRequests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.items.length} ítems
                  </option>
                ))}
              </Select>
              {selectedRequest ? (
                <div className="mt-3 rounded-[3px] border border-line bg-canvas p-3">
                  <ul className="space-y-1">
                    {selectedRequest.items.map((it) => (
                      <li key={it.medicineId} className="flex justify-between gap-2 text-xs">
                        <span className="truncate text-ink">{it.medicineName}</span>
                        <span className="shrink-0 text-ink-soft">
                          {it.quantity} · {formatWeight(it.quantity * it.unitWeightKg)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 border-t border-line pt-2 text-xs text-ink-soft">
                    Carga total estimada:{" "}
                    <strong className="text-ink">{formatWeight(loadWeight)}</strong>
                  </p>
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-xs text-ink-soft">
              No hay solicitudes disponibles para planificar en la demo.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title="Selección de aeronave"
          description="Compatibilidad según carga y autonomía"
        />
        <CardContent className="space-y-2">
          {aircraft.map((a) => {
            const flightMin = estimateFlightMinutes(distanceKm, a.cruiseSpeedKmh);
            const okPayload = canCarryPayload(loadWeight, a.payloadKg);
            const okAutonomy = canCoverAutonomy(flightMin, a.autonomyMin);
            const compatible = okPayload && okAutonomy;
            const isSelected = selectedAircraft?.id === a.id;
            return (
              <button
                key={a.id}
                type="button"
                disabled={!compatible}
                onClick={() => onSelectAircraft(a)}
                className={`w-full rounded-[3px] border p-3 text-left transition-colors ${
                  isSelected
                    ? "border-accent bg-accent/5 ring-1 ring-accent/30"
                    : "border-line bg-surface hover:bg-canvas"
                } ${compatible ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-accent">{a.code}</p>
                    <p className="truncate text-xs font-semibold text-ink">{a.model}</p>
                    <p className="text-[10px] text-ink-soft">
                      {AIRCRAFT_TYPE_LABEL[a.type]} · {a.cruiseSpeedKmh} km/h · carga {a.payloadKg} kg
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {okPayload ? (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                        <CheckCircle2 size={12} /> Carga OK
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-red-600">
                        <XCircle size={12} /> Carga {a.payloadKg} kg
                      </span>
                    )}
                    {okAutonomy ? (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                        <CheckCircle2 size={12} /> Autonomía OK
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-red-600">
                        <XCircle size={12} /> Requiere {Math.round(flightMin)} min
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
          {plannableRequests.length > 0 && !anyCompatible ? (
            <p className="rounded-[3px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700">
              Ninguna aeronave de la flota demo es compatible con esta carga y distancia.
              Considerá dividir la solicitud en misiones más ligeras.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <RouteEstimationCard
        distanceKm={distanceKm}
        hasRequest={!!selectedRequest}
        loadWeight={loadWeight}
        selectedAircraft={selectedAircraft}
      />

      <Button
        variant="primary"
        className="w-full"
        disabled={!selectedRequest || !selectedAircraft}
        onClick={onPlanMission}
      >
        <Rocket size={16} />
        Planificar misión (demo)
      </Button>
    </div>
  );
}

function RouteEstimationCard({
  distanceKm,
  hasRequest,
  loadWeight,
  selectedAircraft,
}: {
  distanceKm: number;
  hasRequest: boolean;
  loadWeight: number;
  selectedAircraft: Aircraft | null;
}) {
  if (!selectedAircraft) {
    return (
      <Card>
        <CardContent className="p-5">
          <p className="text-xs text-ink-soft">
            Seleccioná una aeronave compatible para ver las estimaciones de la ruta.
          </p>
        </CardContent>
      </Card>
    );
  }

  const flightMin = estimateFlightMinutes(distanceKm, selectedAircraft.cruiseSpeedKmh);
  const batteryPct = estimateBatteryPct(flightMin, selectedAircraft.autonomyMin);
  const energyWh = estimateEnergyWh(selectedAircraft.batteryWh, batteryPct);

  return (
    <Card>
      <CardHeader title="Resumen de la ruta" description="Estimaciones simplificadas (demo)" />
      <CardContent>
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-ink-soft">
              <MapPin size={13} /> Distancia geométrica
            </span>
            <strong className="text-ink">{formatKm(distanceKm)}</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-ink-soft">
              <Navigation size={13} /> Tiempo estimado
            </span>
            <strong className="text-ink">{formatDuration(flightMin)}</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-ink-soft">
              <Navigation size={13} /> Carga a transportar
            </span>
            <strong className="text-ink">{hasRequest ? formatWeight(loadWeight) : "—"}</strong>
          </div>
          <div className="pt-1">
            <ProgressBar
              value={batteryPct}
              label="Batería estimada requerida"
              showValue
              tone={batteryPct > 80 ? "danger" : batteryPct > 60 ? "warning" : "success"}
            />
            <p className="mt-1 text-[10px] text-ink-soft">
              ≈ {Math.round(energyWh)} Wh de {selectedAircraft.batteryWh} Wh disponibles
              (modelo lineal sobre autonomía).
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/** Confirmation modal after planning a demo mission. */
export function MissionPlannedModal({
  mission,
  onClose,
}: {
  mission: Mission | null;
  onClose: () => void;
}) {
  return (
    <Modal
      open={!!mission}
      onClose={onClose}
      title="Misión planificada (demostración)"
      description={mission ? `${mission.code} · ${mission.routeLabel}` : undefined}
      footer={
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {mission ? (
        <div className="space-y-3 text-xs">
          <p className="leading-relaxed text-ink-soft">
            Se registró la misión <strong className="text-ink">{mission.code}</strong> en el
            estado en memoria de la demostración, vinculada a la solicitud{" "}
            <strong className="text-ink">{mission.requestCode}</strong> y a la aeronave{" "}
            <strong className="text-ink">{mission.aircraftModel}</strong>, con destino{" "}
            <strong className="text-ink">{DESTINATION_LOCATION.shortName}</strong>.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[3px] bg-canvas p-3">
              <p className="text-[10px] uppercase tracking-wide text-ink-soft">Distancia</p>
              <p className="mt-0.5 text-sm font-bold text-ink">{formatKm(mission.distanceKm)}</p>
            </div>
            <div className="rounded-[3px] bg-canvas p-3">
              <p className="text-[10px] uppercase tracking-wide text-ink-soft">Duración estimada</p>
              <p className="mt-0.5 text-sm font-bold text-ink">{formatDuration(mission.durationMin)}</p>
            </div>
          </div>
          <p className="rounded-[3px] bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            Registro demostrativo: la misión NO se guarda en base de datos y desaparece al
            recargar la página. Consultala en la sección Misiones durante esta sesión.
          </p>
        </div>
      ) : null}
    </Modal>
  );
}