import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import {
  createMedicine,
  createStock,
  deleteMedicine,
  resolveOriginLocationId,
  updateMedicine,
  updateStockThreshold,
} from "../../services/inventory";
import type { MedicineCreatePayload } from "../../services/inventory";
import type { MedicineView, StockRecord } from "../../types/api";
import { useToast } from "../../contexts/ToastContext";
import { apiErrorMessage } from "../../utils/apiErrors";
import { Field, Input, Select } from "../ui/Input";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

interface MedicineFormProps {
  open: boolean;
  onClose: () => void;
  /** Reload the page data after a successful save (create or edit). */
  onSaved: () => void;
  /** When set the form edits this medicine instead of creating one. */
  medicine?: MedicineView | null;
  /** Live stock records; used to edit the min-stock threshold. */
  stockRecords?: StockRecord[];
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

type FormValues = typeof EMPTY;

/** Catalog fields shared by create (POST) and edit (PATCH) payloads. */
type CatalogFields = Omit<MedicineCreatePayload, "code">;

const DEFAULT_CATEGORY = "General";
const DEFAULT_UNIT = "unidad";
const DEFAULT_UNIT_WEIGHT_KG = 0.01;
const DEFAULT_SUPPLIER = "Proveedor (demo)";

function buildCatalogPayload(form: FormValues): CatalogFields {
  return {
    name: form.name.trim(),
    category: form.category.trim() || DEFAULT_CATEGORY,
    presentation: form.presentation.trim(),
    unit: form.unit.trim() || DEFAULT_UNIT,
    unit_weight_kg: Number(form.unitWeightKg) || DEFAULT_UNIT_WEIGHT_KG,
    expiry_date: form.expiryDate,
    supplier: form.supplier.trim() || DEFAULT_SUPPLIER,
    storage: form.storage,
  };
}

/**
 * Register or edit a medicine against the real API.
 *
 * Create: POST /inventory/medicines followed by its initial stock at the
 * origin warehouse (POST /inventory/stock, which opens the audited ledger).
 * If the stock step fails, the just-created medicine is deleted so a
 * retry does not hit 409 "Code already registered".
 * Edit: PATCH /inventory/medicines/{id} for the catalog fields and, when
 * the threshold changed, PATCH /inventory/stock/{id}. Quantities move
 * only via movements.
 */
export function MedicineForm({
  open,
  onClose,
  onSaved,
  medicine = null,
  stockRecords = [],
}: MedicineFormProps) {
  const editing = medicine !== null;
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const { toastError } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const stockRecord = editing
    ? stockRecords.find((s) => s.medicine_id === medicine.id) ?? null
    : null;

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (medicine) {
      setForm({
        code: medicine.code,
        name: medicine.name,
        category: medicine.category,
        presentation: medicine.presentation,
        unit: medicine.unit,
        // Shape-only value: quantities are never edited here, they move
        // exclusively through audited movements.
        stock: "0",
        minStock: String(stockRecord ? stockRecord.min_stock : medicine.minStock),
        unitWeightKg: String(medicine.unitWeightKg),
        expiryDate: medicine.expiryDate,
        supplier: medicine.supplier,
        storage: medicine.storage,
      });
    } else {
      setForm(EMPTY);
    }
    // stockRecord derives from medicine + stockRecords; re-seeding on
    // medicine changes is enough for the modal lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, medicine]);

  const set =
    (key: keyof typeof EMPTY) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const valid =
    form.code.trim().length >= 3 &&
    form.name.trim().length >= 3 &&
    form.presentation.trim().length >= 1 &&
    form.expiryDate !== "";

  const handleSubmit = async () => {
    if (submitting || !valid) return;
    setSubmitting(true);
    setError(null);
    try {
      if (editing && medicine) {
        await updateMedicine(medicine.id, buildCatalogPayload(form));
        if (stockRecord !== null) {
          const newMin = Number(form.minStock) || 0;
          if (newMin !== stockRecord.min_stock) {
            try {
              await updateStockThreshold(stockRecord.id, newMin);
            } catch (thresholdErr) {
              // Catalog fields persisted; only the threshold failed. The
              // modal stays open with a specific message and a retry is
              // safe (both PATCHes are idempotent).
              const message = apiErrorMessage(
                thresholdErr,
                "El cat\u00e1logo se actualiz\u00f3, pero el umbral de stock no pudo guardarse. Int\u00e9ntalo de nuevo.",
              );
              setError(message);
              toastError(message);
              return;
            }
          }
        }
      } else {
        const created = await createMedicine({
          code: form.code.trim(),
          ...buildCatalogPayload(form),
        });
        try {
          const locationId = await resolveOriginLocationId();
          await createStock({
            medicine_id: created.id,
            location_id: locationId,
            quantity: Number(form.stock) || 0,
            min_stock: Number(form.minStock) || 0,
            reason: "registro desde la interfaz",
          });
        } catch (stockErr) {
          // Two-step create compensation: remove the just-created
          // medicine (the backend allows deletion while it has no stock
          // records) so a retry does not hit 409 on the code.
          let compensated = false;
          try {
            await deleteMedicine(created.id);
            compensated = true;
          } catch {
            // Compensation failed too: the medicine stays without stock.
          }
          const message = apiErrorMessage(
            stockErr,
            compensated
              ? "No se pudo crear el stock inicial; el medicamento fue retirado. Int\u00e9ntalo de nuevo."
              : "El medicamento qued\u00f3 registrado sin stock inicial. Pulsa Actualizar y ed\u00edtalo m\u00e1s tarde.",
          );
          setError(message);
          toastError(message);
          if (!compensated) {
            // Refresh so the half-created medicine is visible and editable.
            onSaved();
          }
          return;
        }
      }
      onSaved();
      onClose();
    } catch (err) {
      const message = apiErrorMessage(
        err,
        editing
          ? "No se pudo guardar el cambio."
          : "No se pudo registrar el medicamento.",
      );
      setError(message);
      toastError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Editar medicamento" : "Registrar medicamento"}
      description={
        editing
          ? "Los cambios persisten en PostgreSQL; el c\u00f3digo \u00fanico no se puede modificar."
          : "El registro persiste en PostgreSQL y abre su historial de movimientos."
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => void handleSubmit()} disabled={submitting || !valid}>
            {submitting
              ? "Guardando\u2026"
              : editing
                ? "Guardar cambios"
                : "Registrar"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={"C\u00f3digo \u00fanico"} hint={editing ? "Inmutable (clave natural)" : undefined}>
          <Input
            value={form.code}
            onChange={set("code")}
            placeholder="Ej. MED-007"
            disabled={editing}
          />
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
        {!editing ? (
          <Field label="Cantidad inicial">
            <Input type="number" min="0" value={form.stock} onChange={set("stock")} />
          </Field>
        ) : null}
        {editing && stockRecord === null ? null : (
          <Field
            label={"Stock m\u00ednimo"}
            hint={editing ? "Umbral en la bodega de origen" : undefined}
          >
            <Input type="number" min="0" value={form.minStock} onChange={set("minStock")} />
          </Field>
        )}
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
        {editing
          ? "Se actualiza el cat\u00e1logo y, si cambia el umbral, la bodega lo aplica de inmediato. Las cantidades solo cambian por movimientos auditados."
          : "El medicamento se registra en el cat\u00e1logo y su stock inicial se crea en la bodega de origen con un movimiento de entrada auditable."}
      </p>
    </Modal>
  );
}