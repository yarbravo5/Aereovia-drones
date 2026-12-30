import { useCallback, useEffect, useMemo, useState } from "react";
import { PackagePlus, Search, Eye, Package, RefreshCw, TriangleAlert } from "lucide-react";
import type { MedicineView, StockAlert, StockRecord } from "../../types/api";
import {
  listAlerts,
  listMedicines,
  listStock,
  mergeMedicineStock,
} from "../../services/inventory";
import { useAuth } from "../../contexts/AuthContext";
import { canInventoryWrite } from "../../utils/permissions";
import { stockStatusOf, STOCK_STATUS } from "../../utils/statusMaps";
import { formatNumber } from "../../utils/format";
import { apiErrorMessage } from "../../utils/apiErrors";
import { PageHeader } from "../../components/common/PageHeader";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import { StatusBadge } from "../../components/ui/Badge";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { MedicineForm } from "../../components/inventory/MedicineForm";
import { MedicineDetail } from "../../components/inventory/MedicineDetail";

type StatusFilter = "all" | "ok" | "low" | "out";

/** Max medicine codes shown in the alert banner before the "+N more". */
const ALERT_PREVIEW_COUNT = 6;

const stockRatio = (m: MedicineView) =>
  Math.min(100, (m.stock / Math.max(1, m.minStock)) * 100);

const toneOf = (s: "ok" | "low" | "out"): "success" | "warning" | "danger" =>
  s === "out" ? "danger" : s === "low" ? "warning" : "success";

const STATUS_EDGE: Record<"ok" | "low" | "out", string> = {
  ok: "bg-success",
  low: "bg-warning",
  out: "bg-danger",
};

/**
 * Inventory screen - live catalog from the API (Phase 3).
 * Medicines and stock levels come from PostgreSQL; alerts are computed
 * by the backend and every stock change is audited server-side.
 */
export default function InventoryPage() {
  const { user } = useAuth();
  // Mirrors the backend matrix (utils/permissions.ts); the API is the
  // real enforcement, this only hides the mutation controls.
  const canWrite = canInventoryWrite(user);

  const [views, setViews] = useState<MedicineView[]>([]);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [stockRecords, setStockRecords] = useState<StockRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MedicineView | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  /** Reload everything; resolves false when the catalog itself failed. */
  const load = useCallback(async (): Promise<boolean> => {
    try {
      setError(null);
      const [medicines, stock] = await Promise.all([listMedicines(), listStock()]);
      setViews(mergeMedicineStock(medicines, stock));
      setStockRecords(stock);
      try {
        setAlerts(await listAlerts());
      } catch {
        // The alert banner is derived read-only data: when it fails the
        // catalog must still render, keeping the last known alerts.
      }
      return true;
    } catch (err) {
      setError(apiErrorMessage(err, "No se pudo cargar el inventario desde la API."));
      return false;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(async (): Promise<boolean> => {
    setRefreshing(true);
    return load();
  }, [load]);

  const categories = useMemo(() => {
    const unique = new Set(views.map((m) => m.category));
    return [...unique].sort((a, b) => a.localeCompare(b));
  }, [views]);

  const counts = useMemo(() => {
    let ok = 0;
    let low = 0;
    let out = 0;
    for (const m of views) {
      const s = stockStatusOf(m.stock, m.minStock);
      if (s === "ok") ok += 1;
      else if (s === "low") low += 1;
      else out += 1;
    }
    return { ok, low, out };
  }, [views]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return views.filter((m) => {
      const matchesSearch =
        q === "" || m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q);
      const matchesCategory = category === "all" || m.category === category;
      const matchesStatus =
        statusFilter === "all" || stockStatusOf(m.stock, m.minStock) === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [views, search, category, statusFilter]);

  const selected = useMemo(
    () => views.find((m) => m.id === selectedId) ?? null,
    [views, selectedId],
  );

  const total = views.length;

  const pills: { key: StatusFilter; label: string; value: number; dot: string; num: string }[] = [
    { key: "all", label: "Total", value: total, dot: "bg-primary", num: "text-primary" },
    { key: "ok", label: "Suficiente", value: counts.ok, dot: "bg-success", num: "text-success" },
    { key: "low", label: "Stock bajo", value: counts.low, dot: "bg-warning", num: "text-warning" },
    { key: "out", label: "Agotado", value: counts.out, dot: "bg-danger", num: "text-danger" },
  ];

  const alertCodes = alerts.map((a) => a.medicine_code);
  const shownAlertCodes = alertCodes.slice(0, ALERT_PREVIEW_COUNT).join(", ");
  const extraAlerts = alertCodes.length - ALERT_PREVIEW_COUNT;

  // After a save: refresh from the DB and, on edit, reopen the detail
  // with the persisted data so the update is visible immediately.
  const handleSaved = () => {
    if (editing) {
      const editedId = editing.id;
      // Reopen only when the reload succeeded: otherwise the modal would
      // cover the page error banner and show stale pre-edit data.
      void refresh().then((ok) => {
        if (ok) setSelectedId(editedId);
      });
    } else {
      void refresh();
    }
  };

  return (
    <div>
      <PageHeader
        title="Inventario de medicamentos"
        description={"Cat\u00e1logo y niveles de stock por bodega, en vivo desde la API (PostgreSQL)."}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw size={15} className={refreshing ? "animate-spin" : undefined} />
              Actualizar
            </Button>
            {canWrite ? (
              <Button variant="primary" onClick={() => setFormOpen(true)}>
                <PackagePlus size={16} />
                Registrar medicamento
              </Button>
            ) : null}
          </div>
        }
      />

      {alerts.length > 0 ? (
        <div className="mb-4 flex items-center gap-2 rounded-[4px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11.5px] text-amber-800">
          <TriangleAlert size={14} className="shrink-0" />
          <span>
            <strong>{alerts.length}</strong>{" alerta(s) de stock calculadas por el backend: "}
            {shownAlertCodes}
            {extraAlerts > 0 ? ` \u2026y ${extraAlerts} m\u00e1s` : ""}
          </span>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4 flex flex-col gap-2 rounded-[4px] border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-medium">{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            <RefreshCw size={13} />
            Reintentar
          </Button>
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-lg border border-dashed border-line bg-surface/50 py-16 text-center">
          <Package size={28} strokeWidth={1.5} className="mx-auto animate-pulse text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-ink">{"Cargando inventario\u2026"}</p>
          <p className="mt-1 text-xs text-ink-soft">Consultando la API del backend.</p>
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {pills.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setStatusFilter((f) => (f === p.key ? "all" : p.key))}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 ${
                  statusFilter === p.key
                    ? "border-accent/60 bg-accent-soft/50"
                    : "border-line bg-surface hover:border-ink-soft/40"
                }`}
              >
                <span className={`font-mono text-xl font-bold leading-none ${p.num}`}>{p.value}</span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${p.dot}`} />
                  <span className="truncate text-[11px] font-medium text-ink">{p.label}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={"Buscar por nombre o c\u00f3digo\u2026"}
                className="pl-9"
              />
            </div>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto min-w-[170px]">
              <option value="all">{"Todas las categor\u00edas"}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-auto min-w-[150px]"
            >
              <option value="all">Todos los estados</option>
              <option value="ok">Suficiente</option>
              <option value="low">Stock bajo</option>
              <option value="out">Agotado</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-surface/50 py-16 text-center">
              <Package size={28} strokeWidth={1.5} className="mx-auto text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-ink">Sin resultados</p>
              <p className="mt-1 text-xs text-ink-soft">{"Prueba ajustar la b\u00fasqueda o los filtros."}</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((m, i) => {
                const status = stockStatusOf(m.stock, m.minStock);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedId(m.id)}
                    className="av-card-enter group w-full overflow-hidden rounded-lg border border-line bg-surface text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-ink-soft/50 hover:shadow-md"
                    style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}
                  >
                    <span aria-hidden className={`block h-[3px] w-full ${STATUS_EDGE[status]}`} />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <span className="max-w-[62%] truncate rounded-[3px] bg-canvas px-2 py-[3px] font-mono text-[9px] uppercase tracking-[0.08em] text-ink-soft">
                          {m.category}
                        </span>
                        <span className="shrink-0">
                          <StatusBadge config={STOCK_STATUS[status]} />
                        </span>
                      </div>
                      <h3 className="mt-3 text-[13.5px] font-semibold leading-snug text-ink">{m.name}</h3>
                      <p className="mt-1 text-[11px] text-ink-soft">{m.presentation}</p>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <div>
                          <p className="font-mono text-lg font-bold leading-none text-ink">
                            {formatNumber(m.stock)}
                            <span className="ml-1 font-mono text-[10px] font-normal uppercase tracking-wide text-ink-soft">
                              {m.unit}
                            </span>
                          </p>
                          <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-slate-400">
                            {"m\u00ednimo "}{formatNumber(m.minStock)}
                          </p>
                        </div>
                        <div className="w-24 shrink-0">
                          <ProgressBar value={stockRatio(m)} size="sm" tone={toneOf(status)} />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-line/60 px-4 py-2">
                      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-slate-400">{m.code}</span>
                      <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft opacity-0 transition-opacity group-hover:opacity-100">
                        <Eye size={11} />
                        Ver detalle
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-soft">
            <Package size={13} />
            {filtered.length} de {total} referencias - datos en vivo - pulsa una tarjeta
            para ver el detalle y su {"auditor\u00eda"}
          </p>
        </>
      )}

      <MedicineForm
        open={formOpen || editing !== null}
        medicine={editing}
        stockRecords={stockRecords}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />
      {selected ? (
        <MedicineDetail
          medicine={selected}
          stockRecords={stockRecords}
          onClose={() => setSelectedId(null)}
          onEdit={() => {
            setEditing(selected);
            setSelectedId(null);
          }}
          onChanged={() => void refresh()}
        />
      ) : null}
    </div>
  );
}