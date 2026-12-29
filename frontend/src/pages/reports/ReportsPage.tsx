import { useMemo, useState } from "react";
import { BarChart3, ClipboardList, Clock, Package, Route } from "lucide-react";
import { useMockData } from "../../contexts/MockDataContext";
import { MISSIONS_BY_MONTH } from "../../mocks/missions";
import { REQUEST_STATUS, stockStatusOf } from "../../utils/statusMaps";
import type { RequestStatus } from "../../types";
import { formatDate, formatDuration } from "../../utils/format";
import { formatKm as fmtKm } from "../../utils/geo";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { StatCard } from "../../components/ui/StatCard";
import { DonutChart, VBarChart } from "../../components/ui/charts";
import { EmptyRow, Table, TBody, TD, THead, TR } from "../../components/ui/Table";
import { StatusBadge } from "../../components/ui/Badge";
import { MISSION_STATUS } from "../../utils/statusMaps";
import { Field, Input } from "../../components/ui/Input";

export default function ReportsPage() {
  const { requests, missions, medicines } = useMockData();
  const [from, setFrom] = useState("2026-11-01");
  const [to, setTo] = useState("2026-12-31");

  const filteredMissions = useMemo(() => {
    return missions.filter((m) => {
      const date = m.createdAt.slice(0, 10);
      return (!from || date >= from) && (!to || date <= to);
    });
  }, [missions, from, to]);

  const completed = filteredMissions.filter((m) => m.status === "completed");
  const totalDistance = completed.reduce((acc, m) => acc + m.distanceKm, 0);
  const avgDuration =
    completed.length > 0 ? completed.reduce((acc, m) => acc + m.durationMin, 0) / completed.length : 0;

  const requestsByStatus = (Object.keys(REQUEST_STATUS) as RequestStatus[]).map((status) => ({
    label: REQUEST_STATUS[status].label,
    value: requests.filter((r) => r.status === status).length,
    tone: REQUEST_STATUS[status].tone,
  }));

  const lowStock = medicines.filter((m) => stockStatusOf(m.stock, m.minStock) === "low").length;
  const outStock = medicines.filter((m) => stockStatusOf(m.stock, m.minStock) === "out").length;
  const okPct = medicines.length > 0
    ? Math.round(((medicines.length - lowStock - outStock) / medicines.length) * 100)
    : 0;

  return (
    <div>
      <PageHeader
        title="Reportes e indicadores"
        description="Consolidado de la operación logística simulada (datos de demostración)."
      />

      <DemoBanner>
        Indicadores calculados en el navegador a partir de los mocks. La generación de
        reportes en el backend se implementa en la Fase 9 del roadmap.
      </DemoBanner>

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Desde" className="w-40">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Hasta" className="w-40">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <p className="text-xs text-ink-soft">
            {filteredMissions.length} misiones en el rango seleccionado
          </p>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={ClipboardList} label="Total solicitudes" value={requests.length} tone="primary" />
        <StatCard icon={Route} label="Misiones realizadas" value={filteredMissions.length} tone="accent" />
        <StatCard icon={BarChart3} label="Misiones completadas" value={completed.length} tone="success" />
        <StatCard icon={Route} label="Distancia total estimada" value={fmtKm(totalDistance)} tone="accent" />
        <StatCard icon={Clock} label="Tiempo promedio de recorrido" value={formatDuration(avgDuration)} tone="primary" />
        <StatCard icon={Package} label="Medicamentos entregados (Dic)" value="1 240 unidades" tone="success" hint="Dato ficticio del reporte demo" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Misiones por mes" description="Histórico de la operación (demo)" />
          <CardContent>
            <VBarChart data={MISSIONS_BY_MONTH} unit=" misiones" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Solicitudes por estado" description="Distribución actual (demo)" />
          <CardContent>
            <DonutChart data={requestsByStatus} centerLabel="solicitudes" centerValue={requests.length} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader title="Historial de misiones" description={`Rango ${from} → ${to}`} />
          <div className="overflow-x-auto">
            <Table>
              <THead columns={["Código", "Fecha", "Aeronave", "Distancia", "Duración", "Estado"]} />
              <TBody>
                {filteredMissions.length === 0 ? (
                  <EmptyRow colSpan={6} message="Sin misiones en el rango seleccionado." />
                ) : (
                  filteredMissions.map((m) => (
                    <TR key={m.id}>
                      <TD className="font-mono text-xs font-semibold text-accent">{m.code}</TD>
                      <TD className="text-ink-soft">{formatDate(m.createdAt)}</TD>
                      <TD className="text-xs font-medium text-ink">{m.aircraftModel}</TD>
                      <TD className="text-ink-soft">{fmtKm(m.distanceKm)}</TD>
                      <TD className="text-ink-soft">
                        {m.status === "cancelled" ? "—" : formatDuration(m.durationMin)}
                      </TD>
                      <TD>
                        <StatusBadge config={MISSION_STATUS[m.status]} />
                      </TD>
                    </TR>
                  ))
                )}
              </TBody>
            </Table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Indicadores de inventario" description="Estado actual (demo)" />
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[3px] bg-canvas p-3">
                <p className="text-[10px] uppercase tracking-wide text-ink-soft">Referencias</p>
                <p className="mt-0.5 text-lg font-bold text-ink">{medicines.length}</p>
              </div>
              <div className="rounded-[3px] bg-canvas p-3">
                <p className="text-[10px] uppercase tracking-wide text-ink-soft">Nivel suficiente</p>
                <p className="mt-0.5 text-lg font-bold text-success">{okPct} %</p>
              </div>
              <div className="rounded-[3px] border border-amber-200 bg-amber-50/60 p-3">
                <p className="text-[10px] uppercase tracking-wide text-amber-700">Stock bajo</p>
                <p className="mt-0.5 text-lg font-bold text-amber-700">{lowStock}</p>
              </div>
              <div className="rounded-[3px] border border-red-200 bg-red-50/60 p-3">
                <p className="text-[10px] uppercase tracking-wide text-red-700">Agotados</p>
                <p className="mt-0.5 text-lg font-bold text-red-700">{outStock}</p>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-soft">
              Los niveles se calculan contra el stock mínimo definido por referencia. Los
              indicadores oficiales se calcularán en el backend (Fase 9).
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}