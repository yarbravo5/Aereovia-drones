import { useCallback, useEffect, useState } from "react";
import { ClipboardList, Minus, Plus } from "lucide-react";
import type { MedicineView, MovementEntry, MovementType, StockRecord } from "../../types/api";
import { createMovement, listMovements } from "../../services/inventory";
import { useAuth } from "../../contexts/AuthContext";
import { canInventoryWrite } from "../../utils/permissions";
import { useToast } from "../../contexts/ToastContext";
import { apiErrorMessage } from "../../utils/apiErrors";
import { formatDate, formatDateTime } from "../../utils/format";
import { stockStatusOf, STOCK_STATUS } from "../../utils/statusMaps";
import { StatusBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { ProgressBar } from "../ui/ProgressBar";

const MOVEMENT_LABELS: Record<MovementType, string> = {
  entrada: "Entrada",
  salida: "Salida",
  ajuste: "Ajuste",
};

const MOVEMENT_TONES: Record<MovementType, string> = {
  entrada: "bg-success-soft text-success",
  salida: "bg-danger-soft text-danger",
  ajuste: "bg-accent-soft text-accent",
};

/** Detail modal: live stock + the full audited movement ledger. */
export function MedicineDetail({
  medicine,
  stockRecords,
  onClose,
  onEdit,
  onChanged,
}: {
  medicine: MedicineView;
  /** Live stock records for the whole catalog; the record matching
   * medicine_id is the adjustment target. */
  stockRecords: StockRecord[];
  onClose: () => void;
  /** Open the edit form prefilled with this medicine. */
  onEdit: () => void;
  /** Reload the page data after a successful movement. */
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const canWrite = canInventoryWrite(user);

  const [movements, setMovements] = useState<MovementEntry[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toastError } = useToast();

  const loadMovements = useCallback(async () => {
    setLoadingMovements(true);
    try {
      setMovements(await listMovements({ medicine_id: medicine.id, limit: 50 }));
    } catch (err) {
      const message = apiErrorMessage(err, "No se pudo cargar la auditor\u00eda.");
      setError(message);
      toastError(message);
    } finally {
      setLoadingMovements(false);
    }
  }, [medicine.id]);

  useEffect(() => {
    void loadMovements();
  }, [loadMovements]);

  const status = stockStatusOf(medicine.stock, medicine.minStock);
  const ratio = Math.min(100, (medicine.stock / Math.max(1, medicine.minStock * 2)) * 100);

  // The stock record is the audited adjustment target; the seed keeps one
  // record per medicine at the origin warehouse.
  const stockRecord = stockRecords.find((s) => s.medicine_id === medicine.id) ?? null;
  const inventoryId = stockRecord?.id ?? null;

  const adjust = async (type: "entrada" | "salida", quantity: number) => {
    if (busy || inventoryId === null) return;
    setBusy(true);
    setError(null);
    try {
      await createMovement({
        inventory_id: inventoryId,
        type,
        quantity,
        reason: "ajuste desde la interfaz",
      });
      await loadMovements();
      onChanged();
    } catch (err) {
      const message = apiErrorMessage(err, "No se pudo registrar el movimiento.");
      setError(message);
      toastError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={medicine.name}
      description={`${medicine.code} \u00b7 ${medicine.category}`}
      size="lg"
      footer={
        <>
          {canWrite ? (
            <Button variant="primary" onClick={onEdit}>
              Editar
            </Button>
          ) : null}
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3">
        <StatusBadge config={STOCK_STATUS[status]} />
        <span className="text-xs text-ink-soft">
          Stock {medicine.stock} {medicine.unit}{" \u00b7 m\u00ednimo "}{medicine.minStock}
        </span>
      </div>

      <div className="mt-4">
        <ProgressBar
          value={ratio}
          tone={status === "out" ? "danger" : status === "low" ? "warning" : "success"}
          label="Nivel de inventario"
          showValue
        />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">{"Presentaci\u00f3n"}</dt>
          <dd className="mt-0.5 font-medium text-ink">{medicine.presentation}</dd>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Peso unitario</dt>
          <dd className="mt-0.5 font-medium text-ink">{medicine.unitWeightKg.toFixed(3)} kg</dd>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Vencimiento</dt>
          <dd className="mt-0.5 font-medium text-ink">{formatDate(medicine.expiryDate)}</dd>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Proveedor</dt>
          <dd className="mt-0.5 font-medium text-ink">{medicine.supplier}</dd>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Almacenamiento</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {medicine.storage === "cold" ? "Cadena de fr\u00edo" : "Temperatura ambiente"}
          </dd>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Peso total en stock</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {(medicine.stock * medicine.unitWeightKg).toFixed(2)} kg
          </dd>
        </div>
      </dl>

      {canWrite ? (
        <div className="mt-5 rounded-[3px] border border-line p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
            {stockRecord
              ? `Ajuste de stock en ${stockRecord.location_name} (auditado en el backend)`
              : "Ajuste de stock (auditado en el backend)"}
          </p>
          {inventoryId === null ? (
            <p className="text-[11px] text-ink-soft">
              {"Este medicamento a\u00fan no tiene registros de stock en ninguna bodega."}
            </p>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label="Restar 10"
                disabled={busy}
                onClick={() => void adjust("salida", 10)}
              >
                <Minus size={14} />
              </Button>
              <span className="w-16 text-center text-sm font-semibold text-ink">{medicine.stock}</span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Sumar 10"
                disabled={busy}
                onClick={() => void adjust("entrada", 10)}
              >
                <Plus size={14} />
              </Button>
              <span className="ml-2 text-[11px] text-ink-soft">
                Cada cambio genera un movimiento auditable (POST /inventory/movements).
              </span>
            </div>
          )}
        </div>
      ) : null}

      <div className="mt-5 rounded-[3px] border border-line">
        <p className="flex items-center gap-1.5 border-b border-line px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
          <ClipboardList size={12} />
          {"Historial de movimientos (auditor\u00eda)"}
        </p>
        {loadingMovements ? (
          <p className="px-3 py-4 text-[11px] text-ink-soft">{"Cargando movimientos\u2026"}</p>
        ) : movements.length === 0 && error === null ? (
          <p className="px-3 py-4 text-[11px] text-ink-soft">Sin movimientos registrados.</p>
        ) : (
          <ul className="max-h-56 overflow-y-auto">
            {movements.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-3 border-b border-line/50 px-3 py-2 last:border-0"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={`shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${MOVEMENT_TONES[entry.type]}`}
                  >
                    {MOVEMENT_LABELS[entry.type]}
                  </span>
                  <span
                    className={`shrink-0 font-mono text-[11px] font-bold ${
                      entry.quantity > 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity}
                  </span>
                  <span className="truncate text-[11px] text-ink-soft">
                    {entry.reason ?? "-"}{" \u00b7 "}{entry.location_name}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[10px] text-ink-soft">{entry.user_email}</span>
                  <span className="block font-mono text-[9px] text-slate-400">
                    {formatDateTime(entry.created_at)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error ? (
        <p className="mt-4 rounded-[3px] bg-red-50 px-3 py-2 text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}