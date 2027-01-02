import { useCallback, useEffect, useState } from "react";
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
  RefreshCw,
  Warehouse,
} from "lucide-react";
import { useMockData } from "../../contexts/MockDataContext";
import { RECENT_ACTIVITIES } from "../../mocks/users";
import { MISSIONS_BY_MONTH, ROUTE_DISTANCE_KM } from "../../mocks/missions";
import { DESTINATION_LOCATION, ORIGIN_LOCATION } from "../../mocks/locations";
import type { LocationRecord, MedicineView, StockAlert } from "../../types/api";
import type { SupplyRequest } from "../../types";
import {
  listAlerts,
  listLocations,
  listMedicines,
  listStock,
  mergeMedicineStock,
} from "../../services/inventory";
import { listRequests } from "../../services/requests";
import { REQUEST_STATUS } from "../../utils/statusMaps";
import type { RequestStatus } from "../../types";
import { formatKm } from "../../utils/geo";
import { estimateFlightMinutes } from "../../utils/simulation";
import { useToast } from "../../contexts/ToastContext";
import { apiErrorMessage } from "../../utils/apiErrors";
import { PageHeader } from "../../components/common/PageHeader";
import { LoadingState } from "../../components/ui/LoadingState";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { HBarList, VBarChart } from "../../components/ui/charts";
import { LowStockList } from "../../components/dashboard/LowStockList";
import { RecentActivityList } from "../../components/dashboard/RecentActivityList";
import { MapView } from "../../components/common/MapView";
import { Button } from "../../components/ui/Button";

const ROUTE_STATS = (routeKm: number, minutes: number, missionsDec: number, fleet: number) => [
  { label: "Distancia de ruta", value: formatKm(routeKm) },
  { label: "Vuelo estimado", value: `${Math.round(minutes)} min` },
  { label: "Misiones (dic, demo)", value: `${missionsDec}` },
  { label: "Flota simulada", value: `${fleet} aeronaves` },
];

/**
 * Dashboard — full-width corridor map, metrics band, ops band, charts.
 *
 * Inventory, stock alerts, supply requests and the corridor location
 * names come from the API (aggregates computed from real data); the
 * aircraft/missions widgets stay on demo data until their phases land
 * (see docs/development/roadmap.md).
 */
export default function DashboardPage() {
  // Missions and aircraft have no backend phase yet: demo data only.
  const { missions, aircraft } = useMockData();

  const [medicines, setMedicines] = useState<MedicineView[]>([]);
  const [requests, setRequests] = useState<SupplyRequest[]>([]);
  const [locations, setLocations] = useState<LocationRecord[]>([]);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toastError } = useToast();

  const load = useCallback(async (): Promise<boolean> => {
    try {
      setError(null);
      const [medicineList, stock, requestViews, alertList] = await Promise.all([
        listMedicines(),
        listStock(),
        listRequests(),
        listAlerts(),
      ]);
      setMedicines(mergeMedicineStock(medicineList, stock));
      setRequests(requestViews);
      setAlerts(alertList);
      // The corridor labels have constant fallbacks: a failing
      // locations read must not blank the whole dashboard.
      let locationList: LocationRecord[] = [];
      try {
        locationList = await listLocations();
      } catch {
        // labels keep the scenario constants
      }
      setLocations(locationList);
      return true;
    } catch (err) {
      const message = apiErrorMessage(err, "No se pudo cargar el tablero desde la API.");
      setError(message);
      toastError(message);
      return false;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toastError]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(async (): Promise<boolean> => {
    setRefreshing(true);
    return load();
  }, [load]);

  const pendingRequests = requests.filter((r) => r.status === "pending").length;
  const availableAircraft = aircraft.filter((a) => a.status === "available").length;
  const completedMissions = missions.filter((m) => m.status === "completed").length;
  // Backend-computed alerts (same source as the inventory page banner), so
  // the two screens never disagree on the alert count.
  const lowStockCount = alerts.length;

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

  // Corridor labels from the database locations; coordinates stay as the
  // scenario constants until Phase 6 (routes) adds them to the API.
  const dbOrigin = locations.find((l) => l.type === "origen") ?? null;
  const dbDestination = locations.find((l) => l.type === "destino") ?? null;
  const originLabel = dbOrigin?.name ?? "Bodega El Tunal";
  const destinationLabel = dbDestination?.name ?? "Hospital de Nazareth";
  const mapOrigin = dbOrigin !== null ? { ...ORIGIN_LOCATION, name: dbOrigin.name } : ORIGIN_LOCATION;
  const mapDestination =
    dbDestination !== null
      ? { ...DESTINATION_LOCATION, name: dbDestination.name }
      : DESTINATION_LOCATION;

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
      hint: `${aircraft.length} aeronaves en la flota (demo)`,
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
        description={"Resumen general de la operaci\u00f3n log\u00edstica simulada de abastecimiento al Hospital de Nazareth."}
        actions={
          <Button variant="outline" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw size={15} className={refreshing ? "animate-spin" : undefined} />
            Actualizar
          </Button>
        }
      />

      {error ? (
        <div className="mb-4 flex flex-col gap-2 rounded-[4px] border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-600 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-medium">{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw size={13} />
            Reintentar
          </Button>
        </div>
      ) : null}

      {loading ? (
        <LoadingState
          title={"Cargando el tablero\u2026"}
          subtitle="Consultando la API del backend."
        />
      ) : (
        <>
          <section className="av-card-enter mb-4 overflow-hidden rounded-lg border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                {"Corredor log\u00edstico \u00b7 El Tunal \u2192 Nazareth"}
              </p>
              <span className="flex items-center gap-2 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-success">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-success/60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
                </span>
                {"Modo demostraci\u00f3n"}
              </span>
            </div>

            <div className="px-5 py-6">
              <div className="flex items-center gap-3 sm:gap-6">
                <div className="flex shrink-0 items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-canvas text-primary">
                    <Warehouse size={20} strokeWidth={1.8} />
                  </span>
                  <div className="hidden sm:block">
                    <p className="text-[12.5px] font-semibold leading-tight text-ink">{originLabel}</p>
                    <p className="mt-0.5 text-[10px] text-ink-soft">{"Origen \u00b7 Tunjuelito (propuesto)"}</p>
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
                    <p className="text-[12.5px] font-semibold leading-tight text-ink">{destinationLabel}</p>
                    <p className="mt-0.5 text-[10px] text-ink-soft">{"Destino \u00b7 Vereda Nazareth, Sumapaz"}</p>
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
              title={"Escenario geogr\u00e1fico"}
              description={"Ruta geom\u00e9trica de demostraci\u00f3n entre el origen propuesto y el Hospital de Nazareth"}
            />
            <div className="h-[22rem] w-full sm:h-[26rem]">
              <MapView
                origin={mapOrigin}
                destination={mapDestination}
                originImage="/images/centro-de-salud-el-tunal.jpeg"
                destinationImage="/images/hospital.jpg"
                interactive={false}
              />
            </div>
          </Card>

          <aside className="mt-4 overflow-hidden rounded-lg border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line bg-canvas/70 px-4 py-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                {"Panel de operaci\u00f3n"}
              </p>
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
                  <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.1em] text-slate-400">demo</span>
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
                description={"Hist\u00f3rico de misiones completadas (demo)"}
              />
              <CardContent>
                <VBarChart data={MISSIONS_BY_MONTH} unit=" misiones" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader title="Solicitudes por estado" description={"Distribuci\u00f3n actual (en vivo)"} />
              <CardContent>
                <HBarList data={requestsByStatus} />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}