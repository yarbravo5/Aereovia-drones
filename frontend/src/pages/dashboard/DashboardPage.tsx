import { ClipboardList, Package, Plane, Radar } from "lucide-react";
import { useMockData } from "../../contexts/MockDataContext";
import { RECENT_ACTIVITIES } from "../../mocks/users";
import { MISSIONS_BY_MONTH } from "../../mocks/missions";
import { DESTINATION_LOCATION, ORIGIN_LOCATION } from "../../mocks/locations";
import { REQUEST_STATUS } from "../../utils/statusMaps";
import type { RequestStatus } from "../../types";
import { formatKm } from "../../utils/geo";
import { estimateFlightMinutes } from "../../utils/simulation";
import { PageHeader } from "../../components/common/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { HBarList, VBarChart } from "../../components/ui/charts";
import { LowStockList } from "../../components/dashboard/LowStockList";
import { RecentActivityList } from "../../components/dashboard/RecentActivityList";
import { MapView } from "../../components/common/MapView";

export default function DashboardPage() {
  const { medicines, requests, missions, aircraft } = useMockData();

  const pendingRequests = requests.filter((r) => r.status === "pending").length;
  const availableAircraft = aircraft.filter((a) => a.status === "available").length;
  const completedMissions = missions.filter((m) => m.status === "completed").length;
  const lowStockCount = medicines.filter((m) => m.stock <= m.minStock).length;

  const requestsByStatus = (Object.keys(REQUEST_STATUS) as RequestStatus[]).map((status) => ({
    label: REQUEST_STATUS[status].label,
    value: requests.filter((r) => r.status === status).length,
    tone: REQUEST_STATUS[status].tone,
  }));

  const referenceAircraft = aircraft.find((a) => a.status === "on_mission") ?? aircraft[0];
  const routeKm = 44.4;
  const estimatedMinutes =
    referenceAircraft ? estimateFlightMinutes(routeKm, referenceAircraft.cruiseSpeedKmh) : 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Resumen general de la operación logística simulada de abastecimiento al Hospital de Nazareth."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Package} label="Medicamentos registrados" value={medicines.length} hint={`${lowStockCount} en alerta de stock`} tone="primary" />
        <StatCard icon={ClipboardList} label="Solicitudes pendientes" value={pendingRequests} hint={`${requests.length} solicitudes totales`} tone="warning" />
        <StatCard icon={Plane} label="Aeronaves disponibles" value={availableAircraft} hint={`${aircraft.length} aeronaves en la flota`} tone="accent" />
        <StatCard icon={Radar} label="Misiones realizadas" value={completedMissions} hint="Misiones completadas (demo)" tone="success" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Solicitudes por estado" description="Distribución actual (demo)" />
          <CardContent>
            <HBarList data={requestsByStatus} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader
            title="Misiones realizadas por mes"
            description="Histórico de misiones completadas (demo)"
          />
          <CardContent>
            <VBarChart data={MISSIONS_BY_MONTH} unit=" misiones" />
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Medicamentos con stock bajo" description="Nivel igual o inferior al mínimo" />
          <CardContent>
            <LowStockList medicines={medicines} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Actividad reciente" description="Últimos eventos de la operación (demo)" />
          <CardContent>
            <RecentActivityList activities={RECENT_ACTIVITIES} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Resumen de la operación" description="Escenario El Tunal → Nazareth" />
          <CardContent>
            <p className="text-xs leading-relaxed text-ink-soft">
              Abastecimiento simulado desde la bodega propuesta en el Hospital El Tunal
              hacia el Hospital de Nazareth (vereda Nazareth, Sumapaz), con monitoreo de
              inventarios, planificación de rutas y misiones virtuales.
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-[3px] bg-canvas p-3">
                <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Distancia estimada</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink">{formatKm(routeKm)}</dd>
              </div>
              <div className="rounded-[3px] bg-canvas p-3">
                <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Tiempo de vuelo est.</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink">{Math.round(estimatedMinutes)} min</dd>
              </div>
              <div className="rounded-[3px] bg-canvas p-3">
                <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Misiones (Dic)</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink">{MISSIONS_BY_MONTH[5].value}</dd>
              </div>
              <div className="rounded-[3px] bg-canvas p-3">
                <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Flota simulada</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink">{aircraft.length} aeronaves</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden">
        <CardHeader
          title="Escenario geográfico"
          description="Ruta geométrica de demostración entre el origen propuesto y el Hospital de Nazareth"
        />
        <div className="h-64 w-full sm:h-72">
          <MapView
            origin={ORIGIN_LOCATION}
            destination={DESTINATION_LOCATION}
            interactive={false}
          />
        </div>
      </Card>
    </div>
  );
}