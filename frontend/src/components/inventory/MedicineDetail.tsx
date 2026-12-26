import { Minus, Plus } from "lucide-react";
import type { Medicine } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { formatDate } from "../../utils/format";
import { stockStatusOf, STOCK_STATUS } from "../../utils/statusMaps";
import { StatusBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { ProgressBar } from "../ui/ProgressBar";

/** Detail modal for a medicine with demo stock adjustments. */
export function MedicineDetail({
  medicine,
  onClose,
}: {
  medicine: Medicine | null;
  onClose: () => void;
}) {
  const { adjustMedicineStock } = useMockData();
  if (!medicine) return null;

  const status = stockStatusOf(medicine.stock, medicine.minStock);
  const ratio = Math.min(100, (medicine.stock / Math.max(1, medicine.minStock * 2)) * 100);

  return (
    <Modal
      open={!!medicine}
      onClose={onClose}
      title={medicine.name}
      description={`${medicine.code} · ${medicine.category}`}
      size="lg"
      footer={<Button variant="outline" onClick={onClose}>Cerrar</Button>}
    >
      <div className="flex items-center gap-3">
        <StatusBadge config={STOCK_STATUS[status]} />
        <span className="text-xs text-ink-soft">
          Stock {medicine.stock} {medicine.unit} · mínimo {medicine.minStock}
        </span>
      </div>

      <div className="mt-4">
        <ProgressBar value={ratio} tone={status === "out" ? "danger" : status === "low" ? "warning" : "success"} label="Nivel de inventario" showValue />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Presentación</dt>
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
            {medicine.storage === "cold" ? "Cadena de frío" : "Temperatura ambiente"}
          </dd>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <dt className="text-[10px] uppercase tracking-wide text-ink-soft">Peso total en stock</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {(medicine.stock * medicine.unitWeightKg).toFixed(2)} kg
          </dd>
        </div>
      </dl>

      <div className="mt-5 rounded-[3px] border border-line p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
          Ajuste de stock (demostración)
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Restar 10" onClick={() => adjustMedicineStock(medicine.id, -10)}>
            <Minus size={14} />
          </Button>
          <span className="w-16 text-center text-sm font-semibold text-ink">{medicine.stock}</span>
          <Button variant="outline" size="icon" aria-label="Sumar 10" onClick={() => adjustMedicineStock(medicine.id, 10)}>
            <Plus size={14} />
          </Button>
          <span className="ml-2 text-[11px] text-ink-soft">Ajustes de ±10 unidades, solo en memoria.</span>
        </div>
      </div>
    </Modal>
  );
}