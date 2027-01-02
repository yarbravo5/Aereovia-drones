import { Battery, Clock, Gauge, Package, Plane, Weight } from "lucide-react";
import { useState } from "react";
import { useMockData } from "../../contexts/MockDataContext";
import type { Aircraft } from "../../types";
import { AIRCRAFT_STATUS, AIRCRAFT_TYPE_LABEL } from "../../utils/statusMaps";
import { formatNumber } from "../../utils/format";
import { ROUTE_DISTANCE_KM } from "../../mocks/missions";
import { estimateFlightMinutes } from "../../utils/simulation";
import { canCoverAutonomy } from "../../utils/simulation";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { StatusBadge } from "../../components/ui/Badge";
import { StatCard } from "../../components/ui/StatCard";
import { EmptyRow } from "../../components/ui/Table";
import { AircraftForm } from "../../components/aircraft/AircraftForm";

function SpecItem({ icon: Icon, label, value }: { icon: typeof Gauge; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[3px] bg-canvas px-3 py-2">
      <Icon size={15} className="shrink-0 text-accent" />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wide text-ink-soft">{label}</p>
        <p className="truncate text-xs font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}

export default function AircraftPage() {
  const { aircraft } = useMockData();
  const [formOpen, setFormOpen] = useState(false);

  const available = aircraft.filter((a) => a.status === "available").length;
  const onMission = aircraft.filter((a) => a.status === "on_mission").length;
  const maintenance = aircraft.filter((a) => a.status === "maintenance").length;

  return (
    <div>
      <PageHeader
        title="Aeronaves no tripuladas"
        description="Flota simulada registrada con sus características técnicas (datos de demostración)."
        actions={
          <Button variant="primary" onClick={() => setFormOpen(true)}>
            <Plane size={16} />
            Registrar aeronave
          </Button>
        }
      />

      <DemoBanner>
        Modelos y especificaciones ficticios. La compatibilidad con la ruta de demostración
        (44.4 km) se calcula con las reglas simplificadas de autonomía y capacidad de carga.
      </DemoBanner>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Plane} label="Flota total" value={aircraft.length} tone="primary" />
        <StatCard icon={Plane} label="Disponibles" value={available} tone="success" />
        <StatCard icon={Plane} label="En misión" value={onMission} tone="accent" />
        <StatCard icon={Plane} label="En mantenimiento" value={maintenance} tone="warning" />
      </div>

      {aircraft.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-line bg-surface/50 py-16 text-center">
          <Plane size={28} strokeWidth={1.5} className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-ink">Sin aeronaves</p>
          <p className="mt-1 text-xs text-ink-soft">Registra la primera aeronave de la flota.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {aircraft.map((a) => {
            const flightMin = estimateFlightMinutes(ROUTE_DISTANCE_KM, a.cruiseSpeedKmh);
            const coversRoute = canCoverAutonomy(flightMin, a.autonomyMin);
            return (
              <Card key={a.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-accent">{a.code}</p>
                    <h3 className="truncate text-sm font-bold text-ink">{a.model}</h3>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {AIRCRAFT_TYPE_LABEL[a.type]}
                    </p>
                  </div>
                  <StatusBadge config={AIRCRAFT_STATUS[a.status]} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <SpecItem icon={Gauge} label="Velocidad crucero" value={`${formatNumber(a.cruiseSpeedKmh)} km/h`} />
                  <SpecItem icon={Clock} label="Autonomía" value={`${a.autonomyMin} min`} />
                  <SpecItem icon={Weight} label="Carga máxima" value={`${a.payloadKg} kg`} />
                  <SpecItem icon={Battery} label="Batería" value={`${formatNumber(a.batteryWh)} Wh`} />
                </div>

                <div
                  className={`mt-4 rounded-[3px] border px-3 py-2 text-[11px] leading-relaxed ${
                    coversRoute
                      ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {coversRoute ? (
                    <>
                      Cubre la ruta demo (44.4 km) en ~{Math.round(flightMin)} min de vuelo
                      (autonomía {a.autonomyMin} min).
                    </>
                  ) : (
                    <>
                      No cubre la ruta demo: requiere ~{Math.round(flightMin)} min con autonomía
                      de {a.autonomyMin} min. Úsala en escenarios más cortos.
                    </>
                  )}
                </div>

                {a.notes ? (
                  <p className="mt-3 flex items-start gap-1.5 text-[11px] text-ink-soft">
                    <Package size={12} className="mt-0.5 shrink-0" />
                    {a.notes}
                  </p>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-6 overflow-x-auto">
        <div className="border-b border-line px-5 py-4">
          <h3 className="text-sm font-semibold text-ink">Tabla comparativa de la flota</h3>
        </div>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas/70">
              {["Código", "Modelo", "Tipo", "Velocidad", "Autonomía", "Carga", "Batería", "Estado"].map((h) => (
                <th key={h} className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {aircraft.length === 0 ? (
              <EmptyRow colSpan={8} message="Sin aeronaves registradas." />
            ) : (
              aircraft.map((a: Aircraft) => (
                <tr key={a.id} className="border-b border-line/60 last:border-0 hover:bg-canvas/40">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-accent">{a.code}</td>
                  <td className="px-4 py-3 font-medium text-ink">{a.model}</td>
                  <td className="px-4 py-3 text-ink-soft">{AIRCRAFT_TYPE_LABEL[a.type]}</td>
                  <td className="px-4 py-3 text-ink-soft">{a.cruiseSpeedKmh} km/h</td>
                  <td className="px-4 py-3 text-ink-soft">{a.autonomyMin} min</td>
                  <td className="px-4 py-3 text-ink-soft">{a.payloadKg} kg</td>
                  <td className="px-4 py-3 text-ink-soft">{a.batteryWh} Wh</td>
                  <td className="px-4 py-3">
                    <StatusBadge config={AIRCRAFT_STATUS[a.status]} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <AircraftForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}