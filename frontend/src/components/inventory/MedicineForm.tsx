import { useState } from "react";
import type { ChangeEvent } from "react";
import {
  createMedicine,
  createStock,
  resolveOriginLocationId,
} from "../../services/inventory";
import { apiErrorMessage } from "../../utils/apiErrors";
import { Field, Input, Select } from "../ui/Input";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

interface MedicineFormProps {
  open: boolean;
  onClose: () => void;
  /** Reload the page data after a successful registration. */
  onCreated: () => void;
}

const EMPTY = {
  code: "",
  name: "",
  category: "",
  presentation: "",
  unit: "caja",
  stock: "0",
  minStock: "0",
  unitWeightKg: "0.02",
  expiryDate: "2027-12-31",
  supplier: "",
  storage: "ambient" as "ambient" | "cold",
};

/**
 * Register a medicine in the real catalog: POST /inventory/medicines
 * followed by its initial stock at the origin warehouse
 * (POST /inventory/stock, which opens the audited ledger).
 */
export function MedicineForm({ open, onClose, onCreated }: MedicineFormProps) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set =
    (key: keyof typeof EMPTY) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const valid =
    form.code.trim().length >= 3 &&
    form.name.trim().length >= 3 &&
    form.presentation.trim().length >= 1;

  const handleSubmit = async () => {
    if (submitting || !valid) return;
    setSubmitting(true);
    setError(null);
    try {
      const medicine = await createMedicine({
        code: form.code.trim(),
        name: form.name.trim(),
        category: form.category.trim() || "General",
        presentation: form.presentation.trim(),
        unit: form.unit.trim() || "unidad",
        unit_weight_kg: Number(form.unitWeightKg) || 0.01,
        expiry_date: form.expiryDate,
        supplier: form.supplier.trim() || "Proveedor (demo)",
        storage: form.storage,
      });
      const locationId = await resolveOriginLocationId();
      await createStock({
        medicine_id: medicine.id,
        location_id: locationId,
        quantity: Number(form.stock) || 0,
        min_stock: Number(form.minStock) || 0,
        reason: "registro desde la interfaz",
      });
      setForm(EMPTY);
      onCreated();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, "No se pudo registrar el medicamento."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar medicamento"
      description={"El registro persiste en PostgreSQL y abre su historial de movimientos."}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => void handleSubmit()} disabled={submitting || !valid}>
            {submitting ? "Registrando\u2026" : "Registrar"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={"C\u00f3digo \u00fanico"}>
          <Input value={form.code} onChange={set("code")} placeholder="Ej. MED-007" />
        </Field>
        <Field label="Nombre comercial">
          <Input value={form.name} onChange={set("name")} placeholder={"Ej. Acetaminof\u00e9n 500 mg"} />
        </Field>
        <Field label={"Categor\u00eda"}>
          <Input value={form.category} onChange={set("category")} placeholder={"Ej. Analg\u00e9sico"} />
        </Field>
        <Field label={"Presentaci\u00f3n"}>
          <Input value={form.presentation} onChange={set("presentation")} placeholder="Ej. Caja x 30 tabletas" />
        </Field>
        <Field label="Unidad">
          <Input value={form.unit} onChange={set("unit")} placeholder={"caja, frasco, bolsa\u2026"} />
        </Field>
        <Field label="Peso unitario (kg)">
          <Input type="number" step="0.001" min="0" value={form.unitWeightKg} onChange={set("unitWeightKg")} />
        </Field>
        <Field label="Cantidad inicial">
          <Input type="number" min="0" value={form.stock} onChange={set("stock")} />
        </Field>
        <Field label={"Stock m\u00ednimo"}>
          <Input type="number" min="0" value={form.minStock} onChange={set("minStock")} />
        </Field>
        <Field label="Fecha de vencimiento">
          <Input type="date" value={form.expiryDate} onChange={set("expiryDate")} />
        </Field>
        <Field label="Proveedor">
          <Input value={form.supplier} onChange={set("supplier")} placeholder="Ej. Genfar" />
        </Field>
        <Field label="Almacenamiento" className="sm:col-span-2">
          <Select value={form.storage} onChange={set("storage")}>
            <option value="ambient">Temperatura ambiente</option>
            <option value="cold">{"Cadena de fr\u00edo"}</option>
          </Select>
        </Field>
      </div>
      {error ? (
        <p className="mt-4 rounded-[3px] bg-red-50 px-3 py-2 text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      <p className="mt-4 rounded-[3px] bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
        {"El medicamento se registra en el cat\u00e1logo y su stock inicial se crea en la bodega"}
        {"de origen con un movimiento de entrada auditable."}
      </p>
    </Modal>
  );
}