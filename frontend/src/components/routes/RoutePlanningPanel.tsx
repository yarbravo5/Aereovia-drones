import { CheckCircle2, MapPin, Navigation, Package, Rocket, XCircle } from "lucide-react";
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
import { AIRCRAFT_TYPE_LABEL, MISSION_STATUS } from "../../utils/statusMaps";
import { formatDuration, formatWeight } from "../../utils/format";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Select } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { ProgressBar } from "../ui/ProgressBar";
import { StatusBadge } from "../ui/Badge";

const PLANNABLE_STATUSES: SupplyRequest["status"][] = ["pending", "approved", "planning"];

interface RoutePlanningPanelProps {
  selectedRequestId: string | null;
  onSelectRequest: (id: string) => void;
  selectedAircraft: Aircraft | null;
  onSelectAircraft: (aircraft: Aircraft) => void;
  onPlanMission: () => void;
  distanceKm: number;
}

/** Right-hand configuration panel: classic cards, familiar controls. */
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
          description={"Pendientes, aprobadas o en planificaci\u00f3n"}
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
                    {`${r.code} \u00b7 ${r.items.length} \u00edtems`}
                  </option>
                ))}
              </Select>
              {selectedRequest ? (
                <div className="mt-3 rounded-[3px] border border-line/70 bg-canvas/60 p-3">
                  <ul className="space-y-1">
                    {selectedRequest.items.map((it) => (
                      <li key={it.medicineId} className="flex justify-between gap-2 text-xs">
                        <span className="truncate text-ink">{it.medicineName}</span>
                        <span className="shrink-0 text-ink-soft">
                          {`${it.quantity} \u00b7 ${formatWeight(it.quantity * it.unitWeightKg)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 border-t border-line/70 pt-2 text-xs text-ink-soft">
                    {"Carga total estimada: "}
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
          title={"Selecci\u00f3n de aeronave"}
          description={"Compatibilidad seg\u00fan carga y autonom\u00eda"}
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
                aria-pressed={isSelected}
                className={`w-full rounded-[3px] border p-3 text-left transition-colors ${
                  isSelected
                    ? "border-accent bg-accent/[0.04] ring-1 ring-accent/30"
                    : "border-line bg-surface hover:bg-canvas"
                } ${compatible ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-accent">{a.code}</p>
                    <p className="truncate text-xs font-semibold text-ink">{a.model}</p>
                    <p className="text-[10px] text-ink-soft">
                      {`${AIRCRAFT_TYPE_LABEL[a.type]} \u00b7 ${a.cruiseSpeedKmh} km/h \u00b7 carga ${a.payloadKg} kg`}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {okPayload ? (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                        <CheckCircle2 size={12} /> Carga OK
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-red-600">
                        <XCircle size={12} /> {`Carga ${a.payloadKg} kg`}
                      </span>
                    )}
                    {okAutonomy ? (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                        <CheckCircle2 size={12} /> {"Autonom\u00eda OK"}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-red-600">
                        <XCircle size={12} /> {`Requiere ${Math.round(flightMin)} min`}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
          {plannableRequests.length > 0 && !anyCompatible ? (
            <p className="rounded-[3px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700">
              {"Ninguna aeronave de la flota demo es compatible con esta carga y distancia. Consider\u00e1 dividir la solicitud en misiones m\u00e1s ligeras."}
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
        {"Planificar misi\u00f3n (demo)"}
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
            {"Seleccion\u00e1 una aeronave compatible para ver las estimaciones de la ruta."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const flightMin = estimateFlightMinutes(distanceKm, selectedAircraft.cruiseSpeedKmh);
  const batteryPct = estimateBatteryPct(flightMin, selectedAircraft.autonomyMin);
  const energyWh = estimateEnergyWh(selectedAircraft.batteryWh, batteryPct);

  const rows = [
    { icon: MapPin, label: "Distancia geom\u00e9trica", value: formatKm(distanceKm) },
    { icon: Navigation, label: "Tiempo estimado", value: formatDuration(flightMin) },
    {
      icon: Package,
      label: "Carga a transportar",
      value: hasRequest ? formatWeight(loadWeight) : "\u2014",
    },
  ];

  return (
    <Card>
      <CardHeader title="Resumen de la ruta" description="Estimaciones simplificadas (demo)" />
      <CardContent>
        <div className="space-y-3 text-xs">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-ink-soft">
                <row.icon size={13} aria-hidden />
                {row.label}
              </span>
              <strong className="text-ink">{row.value}</strong>
            </div>
          ))}
          <div className="pt-1">
            <ProgressBar
              value={batteryPct}
              label={"Bater\u00eda estimada requerida"}
              showValue
              tone={batteryPct > 80 ? "danger" : batteryPct > 60 ? "warning" : "success"}
            />
            <p className="mt-1 text-[10px] text-ink-soft">
              {`\u2248 ${Math.round(energyWh)} Wh de ${selectedAircraft.batteryWh} Wh disponibles (modelo lineal sobre autonom\u00eda).`}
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
  const rows = mission
    ? [
        { label: "Aeronave", value: mission.aircraftModel },
        { label: "Distancia", value: formatKm(mission.distanceKm) },
        { label: "Duraci\u00f3n", value: formatDuration(mission.durationMin) },
        { label: "Carga", value: formatWeight(mission.payloadKg) },
      ]
    : [];

  return (
    <Modal
      open={!!mission}
      onClose={onClose}
      title={"Misi\u00f3n planificada (demostraci\u00f3n)"}
      description={mission ? `${mission.code} \u00b7 ${mission.routeLabel}` : undefined}
      footer={
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {mission ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge config={MISSION_STATUS[mission.status]} />
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft">
              {`Solicitud ${mission.requestCode}`}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-ink-soft">
            {"Se registr\u00f3 la misi\u00f3n "}
            <strong className="text-ink">{mission.code}</strong>
            {" en el estado en memoria de la demostraci\u00f3n, vinculada a la solicitud "}
            <strong className="text-ink">{mission.requestCode}</strong>
            {" y a la aeronave "}
            <strong className="text-ink">{mission.aircraftModel}</strong>
            {", con destino "}
            <strong className="text-ink">{DESTINATION_LOCATION.shortName}</strong>
            {"."}
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 rounded-[3px] border border-line/60 px-3 py-2 text-xs"
              >
                <span className="shrink-0 text-ink-soft">{row.label}</span>
                <span
                  className="truncate font-mono text-[11px] font-semibold text-ink"
                  title={row.value}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <p className="rounded-[3px] bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700">
            {"Registro demostrativo: la misi\u00f3n NO se guarda en base de datos y desaparece al recargar la p\u00e1gina. Consultala en la secci\u00f3n Misiones durante esta sesi\u00f3n."}
          </p>
        </div>
      ) : null}
    </Modal>
  );
}