import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, ClipboardList, Search, Inbox, RefreshCw } from "lucide-react";
import type { ApiMedicine, LocationRecord } from "../../types/api";
import type { RequestStatus, SupplyRequest } from "../../types";
import { listMedicines, listLocations } from "../../services/inventory";
import { listRequests } from "../../services/requests";
import { useAuth } from "../../contexts/AuthContext";
import { canCreateRequest } from "../../utils/permissions";
import { REQUEST_STATUS } from "../../utils/statusMaps";
import { formatDate } from "../../utils/format";
import { useToast } from "../../contexts/ToastContext";
import { apiErrorMessage } from "../../utils/apiErrors";
import { PageHeader } from "../../components/common/PageHeader";
import { LoadingState } from "../../components/ui/LoadingState";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { StatusBadge } from "../../components/ui/Badge";
import { RequestForm } from "../../components/requests/RequestForm";
import { RequestDetail } from "../../components/requests/RequestDetail";

const STATUS_ORDER: (RequestStatus | "all")[] = [
  "all",
  "pending",
  "approved",
  "planning",
  "in_transit",
  "received",
  "cancelled",
];

const STATUS_DOT: Record<RequestStatus | "all", string> = {
  all: "bg-primary",
  pending: "bg-warning",
  approved: "bg-blue-500",
  planning: "bg-violet-500",
  in_transit: "bg-accent",
  received: "bg-success",
  cancelled: "bg-danger",
};

const STATUS_EDGE: Record<RequestStatus, string> = {
  pending: "bg-warning",
  approved: "bg-blue-500",
  planning: "bg-violet-500",
  in_transit: "bg-accent",
  received: "bg-success",
  cancelled: "bg-danger",
};

/**
 * Requests screen — status summary strip + request card grid, live from
 * the API: every request and its state come from PostgreSQL and every
 * transition is validated and audited server-side (Phase 4).
 */
export default function RequestsPage() {
  const { user } = useAuth();
  // Mirrors the backend matrix (utils/permissions.ts); the API is the
  // real enforcement, this only hides the create button.
  const canCreate = canCreateRequest(user);

  const [requests, setRequests] = useState<SupplyRequest[]>([]);
  const [medicines, setMedicines] = useState<ApiMedicine[]>([]);
  const [destinations, setDestinations] = useState<LocationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toastError } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "all">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async (): Promise<boolean> => {
    try {
      setError(null);
      const [requestViews, medicineList, locations] = await Promise.all([
        listRequests(),
        listMedicines(),
        listLocations(),
      ]);
      setRequests(requestViews);
      setMedicines(medicineList);
      setDestinations(locations.filter((location) => location.type === "destino"));
      return true;
    } catch (err) {
      const message = apiErrorMessage(err, "No se pudo cargar las solicitudes desde la API.");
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

  const counts = useMemo(() => {
    const acc: Record<RequestStatus | "all", number> = {
      all: requests.length,
      pending: 0,
      approved: 0,
      planning: 0,
      in_transit: 0,
      received: 0,
      cancelled: 0,
    };
    for (const r of requests) acc[r.status] += 1;
    return acc;
  }, [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesSearch =
        q === "" ||
        r.code.toLowerCase().includes(q) ||
        r.createdBy.toLowerCase().includes(q) ||
        r.items.some((it) => it.medicineName.toLowerCase().includes(q));
      const matchesStatus = statusFilter === "all" || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  const selected = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? null,
    [requests, selectedId],
  );

  return (
    <div>
      <PageHeader
        title="Solicitudes de abastecimiento"
        description={"Necesidades registradas por el Hospital de Nazareth, en vivo desde la API (PostgreSQL)."}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw size={15} className={refreshing ? "animate-spin" : undefined} />
              Actualizar
            </Button>
            {canCreate ? (
              <Button variant="primary" onClick={() => setFormOpen(true)} disabled={loading || refreshing}>
                <ClipboardList size={16} />
                Nueva solicitud
              </Button>
            ) : null}
          </div>
        }
      />

      {error ? (
        <div className="mb-4 flex flex-col gap-2 rounded-[4px] border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-medium">{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw size={13} />
            Reintentar
          </Button>
        </div>
      ) : null}

      {loading ? (
        <LoadingState
          title={"Cargando solicitudes\u2026"}
          subtitle="Consultando la API del backend."
        />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4 lg:grid-cols-7">
            {STATUS_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter((f) => (f === key ? "all" : key))}
                className={`flex items-center gap-2.5 bg-surface px-3.5 py-3 text-left transition-colors ${
                  statusFilter === key ? "bg-accent-soft/50" : "hover:bg-canvas/80"
                }`}
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[key]}`} />
                <span className="min-w-0">
                  <span className={`block font-mono text-base font-bold leading-none ${
                    statusFilter === key ? "text-accent" : "text-ink"
                  }`}>
                    {counts[key]}
                  </span>
                  <span className="mt-1 block truncate font-mono text-[9px] uppercase tracking-[0.08em] text-ink-soft">
                    {key === "all" ? "Todas" : REQUEST_STATUS[key].label}
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div className="mb-4">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={"Buscar por c\u00f3digo, responsable o medicamento\u2026"}
                className="pl-9"
              />
            </div>
          </div>

          {filtered.length === 0 && error === null ? (
            <div className="rounded-lg border border-dashed border-line bg-surface/50 py-16 text-center">
              <Inbox size={28} strokeWidth={1.5} className="mx-auto text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-ink">Sin solicitudes</p>
              <p className="mt-1 text-xs text-ink-soft">{"Prueba ajustar la b\u00fasqueda o el filtro de estado."}</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((r, i) => {
                const totalQty = r.items.reduce((acc, it) => acc + it.quantity, 0);
                const firstItem = r.items[0]?.medicineName ?? "";
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className="av-card-enter group relative overflow-hidden rounded-lg border border-line bg-surface text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-ink-soft/50 hover:shadow-md"
                    style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}
                  >
                    <span aria-hidden className={`block h-[3px] w-full ${STATUS_EDGE[r.status]}`} />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-[3px] bg-canvas px-2 py-[3px] font-mono text-[9px] uppercase tracking-[0.08em] text-ink-soft">
                          {formatDate(r.createdAt)}
                        </span>
                        <span className="shrink-0">
                          <StatusBadge config={REQUEST_STATUS[r.status]} />
                        </span>
                      </div>
                      <h3 className="mt-3 text-[13.5px] font-semibold leading-snug text-ink">
                        {firstItem}
                        {r.items.length > 1 ? (
                          <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-400">
                            +{r.items.length - 1}{" m\u00e1s"}
                          </span>
                        ) : null}
                      </h3>
                      <p className="mt-1 text-[11px] text-ink-soft">{r.createdBy}</p>
                      <div className="mt-4 flex items-end justify-between gap-2">
                        <div>
                          <p className="font-mono text-lg font-bold leading-none text-ink">
                            {totalQty}
                            <span className="ml-1.5 font-mono text-[10px] font-normal uppercase tracking-wide text-ink-soft">
                              unidades
                            </span>
                          </p>
                        </div>
                        <ChevronRight size={16} className="shrink-0 text-slate-300 transition-colors group-hover:text-accent" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-line/60 px-4 py-2">
                      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-accent">{r.code}</span>
                      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft opacity-0 transition-opacity group-hover:opacity-100">
                        Ver detalle
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <p className="mt-4 text-xs text-ink-soft">
            {filtered.length} de {requests.length} solicitudes - datos en vivo - pulsa una
            tarjeta para ver el detalle y su historial
          </p>
        </>
      )}

      <RequestForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onCreated={() => void refresh()}
        medicines={medicines}
        destinations={destinations}
      />
      {selected ? (
        <RequestDetail
          request={selected}
          onClose={() => setSelectedId(null)}
          onChanged={() => void refresh()}
        />
      ) : null}
    </div>
  );
}