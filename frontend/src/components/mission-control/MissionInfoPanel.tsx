import type { ReactNode } from "react";
import { CalendarClock, Package, Plane } from "lucide-react";
import type { Aircraft, Mission, SupplyRequest } from "../../types";
import { MISSION_STATUS } from "../../utils/statusMaps";
import { formatDate, formatWeight } from "../../utils/format";
import { formatKm } from "../../utils/geo";
import { splitRouteLabel } from "../common/RouteStrip";

interface MissionInfoPanelProps {
  mission: Mission;
  aircraft: Aircraft | null;
  request: SupplyRequest | null;
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 font-mono text-[8.5px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
      {children}
    </p>
  );
}

/**
 * B. Left panel: mission dossier — header, route strip, aircraft block,
 * payload utilization, medicines and footer. All values come from the
 * existing app entities (mock context); every style is theme-token driven.
 */
export function MissionInfoPanel({ mission, aircraft, request }: MissionInfoPanelProps) {
  const statusConfig = MISSION_STATUS[mission.status];
  const { origin, destination } = splitRouteLabel(mission.routeLabel);
  const payloadPct = aircraft
    ? Math.min(100, Math.max(0, (mission.payloadKg / aircraft.payloadKg) * 100))
    : null;

  return (
    <aside className="mcc-panel flex flex-col">
      <div className="divide-y divide-line/50">
        {/* Encabezado: código, solicitud y estado de la misión */}
        <div className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[14px] font-bold tracking-[0.04em] text-accent">
                {mission.code}
              </p>
              <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft">
                {`Solicitud ${mission.requestCode}`}
              </p>
            </div>
            <span className="shrink-0 rounded-[3px] border border-line/50 bg-canvas px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-ink">
              {statusConfig.label}
            </span>
          </div>
        </div>

        {/* Ruta: strip visual origen → destino con distancia */}
        <div className="py-3">
          <SectionLabel>Ruta</SectionLabel>
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-accent/40 bg-accent"
                aria-hidden
              />
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-semibold leading-tight text-ink">
                  {origin}
                </p>
                <p className="truncate font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-soft">
                  Bodega de origen
                </p>
              </div>
            </div>

            <div className="mx-1 flex min-w-8 flex-1 flex-col items-center" aria-hidden>
              <div className="flex w-full items-center gap-1">
                <span className="h-px flex-1 border-t border-dashed border-ink-soft/50" />
                <Plane size={10} className="shrink-0 text-accent" />
              </div>
              <p className="mt-1 font-mono text-[8.5px] tabular-nums text-ink-soft">
                {formatKm(mission.distanceKm)}
              </p>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-2 text-right">
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-semibold leading-tight text-ink">
                  {destination}
                </p>
                <p className="truncate font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-soft">
                  Hospital de destino
                </p>
              </div>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-success/40 bg-success"
                aria-hidden
              />
            </div>
          </div>
        </div>

        {/* Aeronave asignada y sus especificaciones */}
        <div className="py-3">
          <SectionLabel>Aeronave</SectionLabel>
          {aircraft ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[12px] font-semibold text-ink">{aircraft.model}</p>
                <span className="shrink-0 font-mono text-[9px] font-semibold text-accent">
                  {aircraft.code}
                </span>
              </div>
              <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-ink-soft">
                {`${aircraft.cruiseSpeedKmh} km/h \u00b7 autonom\u00eda ${aircraft.autonomyMin} min \u00b7 ${aircraft.batteryWh} Wh`}
              </p>
            </>
          ) : (
            <p className="text-[12px] font-semibold text-ink">{mission.aircraftModel}</p>
          )}
        </div>

        {/* Carga transportada con ocupación de capacidad */}
        <div className="py-3">
          <SectionLabel>Carga transportada</SectionLabel>
          {aircraft && payloadPct !== null ? (
            <>
              <div className="mcc-bar" role="progressbar" aria-label={"Ocupaci\u00f3n de carga"}>
                <div
                  className="mcc-bar__fill mcc-bar__fill--progress"
                  style={{ width: `${payloadPct}%` }}
                />
              </div>
              <p className="mt-1.5 flex items-baseline justify-between font-mono text-[10px]">
                <span className="text-ink">
                  {`${formatWeight(mission.payloadKg)} de ${formatWeight(aircraft.payloadKg)}`}
                </span>
                <span className="text-ink-soft">{`${Math.round(payloadPct)} % de ocupaci\u00f3n`}</span>
              </p>
            </>
          ) : (
            <p className="font-mono text-[10px] text-ink">{formatWeight(mission.payloadKg)}</p>
          )}
        </div>

        {/* Medicamentos de la solicitud */}
        <div className="py-3">
          <SectionLabel>
            <span className="flex items-center gap-1.5">
              <Package size={10} aria-hidden />
              {"Medicamentos de la solicitud"}
            </span>
          </SectionLabel>
          {request && request.items.length > 0 ? (
            <ul className="space-y-1.5">
              {request.items.map((item) => (
                <li
                  key={item.medicineId}
                  className="flex items-baseline justify-between gap-2 text-[11px]"
                >
                  <span className="min-w-0 truncate text-ink">{item.medicineName}</span>
                  <span className="shrink-0 font-mono text-[10px] text-ink-soft">
                    {`\u00d7${item.quantity}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] leading-relaxed text-ink-soft">
              {"Sin \u00edtems registrados en la demo."}
            </p>
          )}
        </div>
      </div>

      {/* Pie: fecha de creación y delimitación académica */}
      <div className="mt-auto border-t border-line/50 pt-3">
        <p className="flex items-center gap-1.5 font-mono text-[9.5px] text-ink-soft">
          <CalendarClock size={11} className="shrink-0" aria-hidden />
          {`Creada el ${formatDate(mission.createdAt)}`}
        </p>
        <p className="mt-2 text-[9px] leading-relaxed text-ink-soft">
          {"Escenario acad\u00e9mico: misiones, rutas y telemetr\u00eda son simulados. Sin autorizaci\u00f3n de vuelo ni transporte f\u00edsico de medicamentos."}
        </p>
      </div>
    </aside>
  );
}