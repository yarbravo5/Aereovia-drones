import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  Hospital,
  Package,
  Plane,
  Radar,
  Warehouse,
} from "lucide-react";
import { useMockData } from "../../contexts/MockDataContext";
import { RECENT_ACTIVITIES } from "../../mocks/users";
import { MISSIONS_BY_MONTH, ROUTE_DISTANCE_KM } from "../../mocks/missions";
import { DESTINATION_LOCATION, ORIGIN_LOCATION } from "../../mocks/locations";
import { REQUEST_STATUS } from "../../utils/statusMaps";
import type { RequestStatus } from "../../types";
import { formatKm } from "../../utils/geo";
import { estimateFlightMinutes } from "../../utils/simulation";
import { PageHeader } from "../../components/common/PageHeader";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { HBarList, VBarChart } from "../../components/ui/charts";
import { LowStockList } from "../../components/dashboard/LowStockList";
import { RecentActivityList } from "../../components/dashboard/RecentActivityList";
import { MapView } from "../../components/common/MapView";

const ROUTE_STATS = (routeKm: number, minutes: number, missionsDec: number, fleet: number) => [
  { label: "Distancia de ruta", value: formatKm(routeKm) },
  { label: "Vuelo estimado", value: `${Math.round(minutes)} min` },
  { label: "Misiones (dic)", value: `${missionsDec}` },
  { label: "Flota simulada", value: `${fleet} aeronaves` },
];

/** Dashboard — full-width corridor map, metrics band, ops band, charts. */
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
  const estimatedMinutes =
    referenceAircraft ? estimateFlightMinutes(ROUTE_DISTANCE_KM, referenceAircraft.cruiseSpeedKmh) : 0;

  // MISSIONS_BY_MONTH (mock array) is ordered Jul..Dic, so index 5 = December.
  const routeStats = ROUTE_STATS(
    ROUTE_DISTANCE_KM,
    estimatedMinutes,
    MISSIONS_BY_MONTH[5].value,
    aircraft.length,
  );

  const tiles = [
    {
      icon: Package,
      label: "Medicamentos",
      value: medicines.length,
      hint: `${lowStockCount} en alerta de stock`,
      tone: "text-primary",
      to: "/inventory",
    },
    {
      icon: ClipboardList,
      label: "Solicitudes pendientes",
      value: pendingRequests,
      hint: `${requests.length} solicitudes totales`,
      tone: "text-warning",
      to: "/requests",
    },
    {
      icon: Plane,
      label: "Aeronaves disponibles",
      value: availableAircraft,
      hint: `${aircraft.length} aeronaves en la flota`,
      tone: "text-accent",
      to: "/aircraft",
    },
    {
      icon: Radar,
      label: "Misiones realizadas",
      value: completedMissions,
      hint: "Misiones completadas (demo)",
      tone: "text-success",
      to: "/missions",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Resumen general de la operación logística simulada de abastecimiento al Hospital de Nazareth."
      />

      <section className="av-card-enter mb-4 overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
            Corredor logístico · El Tunal → Nazareth
          </p>
          <span className="flex items-center gap-2 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-success">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-success/60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
            </span>
            Modo demostración
          </span>
        </div>

        <div className="px-5 py-6">
          <div className="flex items-center gap-3 sm:gap-6">
            <div className="flex shrink-0 items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-canvas text-primary">
                <Warehouse size={20} strokeWidth={1.8} />
              </span>
              <div className="hidden sm:block">
                <p className="text-[12.5px] font-semibold leading-tight text-ink">Bodega El Tunal</p>
                <p className="mt-0.5 text-[10px] text-ink-soft">Origen · Tunjuelito (propuesto)</p>
              </div>
            </div>

            <svg className="h-1.5 w-full min-w-6" preserveAspectRatio="none" viewBox="0 0 100 4" aria-hidden>
              <line
                x1="0"
                y1="2"
                x2="100"
                y2="2"
                stroke="currentColor"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                className="av-route-line text-accent"
              />
            </svg>

            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
              <span className="absolute inset-0 motion-safe:animate-ping rounded-full bg-primary/25" aria-hidden />
              <Plane size={17} className="relative rotate-90" />
            </span>

            <svg className="h-1.5 w-full min-w-6" preserveAspectRatio="none" viewBox="0 0 100 4" aria-hidden>
              <line
                x1="0"
                y1="2"
                x2="100"
                y2="2"
                stroke="currentColor"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                className="av-route-line text-accent"
              />
            </svg>

            <div className="flex shrink-0 items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-[12.5px] font-semibold leading-tight text-ink">Hospital de Nazareth</p>
                <p className="mt-0.5 text-[10px] text-ink-soft">Destino · Vereda Nazareth, Sumapaz</p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-canvas text-danger">
                <Hospital size={20} strokeWidth={1.8} />
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-line border-t border-line/70 sm:grid-cols-4 sm:divide-x">
          {routeStats.map((s) => (
            <div key={s.label} className="px-5 py-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft">{s.label}</p>
              <p className="mt-0.5 font-mono text-base font-bold text-ink">{s.value}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
        {tiles.map((t, i) => (
          <Link
            key={t.to}
            to={t.to}
            className="av-card-enter group flex items-center gap-3 bg-surface px-4 py-3.5 transition-colors hover:bg-canvas/80"
            style={{ animationDelay: `${i * 45}ms` }}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-canvas ${t.tone}`}>
              <t.icon size={18} strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-xl font-bold leading-none text-ink">{t.value}</span>
              <span className="mt-1 block truncate text-[11px] font-medium text-ink">{t.label}</span>
              <span className="block truncate text-[9.5px] text-ink-soft">{t.hint}</span>
            </span>
            <ChevronRight size={15} className="shrink-0 text-slate-300 transition-colors group-hover:text-accent" />
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Escenario geográfico"
          description="Ruta geométrica de demostración entre el origen propuesto y el Hospital de Nazareth"
        />
        <div className="h-[22rem] w-full sm:h-[26rem]">
          <MapView
            origin={ORIGIN_LOCATION}
            destination={DESTINATION_LOCATION}
            interactive={false}
          />
        </div>
      </Card>

      <aside className="mt-4 overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line bg-canvas/70 px-4 py-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            Panel de operación
          </p>
          <span className="rounded-[3px] border border-line bg-surface px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-soft">
            demo
          </span>
        </div>
        <div className="grid divide-y divide-line lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <section>
            <div className="flex items-center justify-between gap-2 px-4 py-2.5">
              <p className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                <AlertTriangle size={13} className="shrink-0 text-warning" />
                Medicamentos en stock bajo
              </p>
              <span className="shrink-0 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-warning">
                {lowStockCount}
              </span>
            </div>
            <div className="border-t border-line px-4 py-4">
              <LowStockList medicines={medicines} />
            </div>
          </section>
          <section>
            <div className="flex items-center justify-between gap-2 px-4 py-2.5">
              <p className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                <Activity size={13} className="shrink-0 text-accent" />
                Actividad reciente
              </p>
            </div>
            <div className="border-t border-line px-4 py-4">
              <RecentActivityList activities={RECENT_ACTIVITIES} />
            </div>
          </section>
        </div>
      </aside>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Misiones realizadas por mes"
            description="Histórico de misiones completadas (demo)"
          />
          <CardContent>
            <VBarChart data={MISSIONS_BY_MONTH} unit=" misiones" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Solicitudes por estado" description="Distribución actual (demo)" />
          <CardContent>
            <HBarList data={requestsByStatus} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
