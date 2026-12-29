import { useState } from "react";
import type { ChangeEvent } from "react";
import type { Medicine } from "../../types";
import { MEDICINE_CATEGORIES } from "../../mocks/medicines";
import { useMockData } from "../../contexts/MockDataContext";
import { Field, Input, Select } from "../ui/Input";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

interface MedicineFormProps {
  open: boolean;
  onClose: () => void;
}

const EMPTY = {
  name: "",
  category: MEDICINE_CATEGORIES[0] ?? "",
  presentation: "",
  unit: "caja",
  stock: "0",
  minStock: "0",
  unitWeightKg: "0.02",
  expiryDate: "2027-12-31",
  supplier: "",
};

/** Visual form to register a demo medicine. Updates in-memory state only. */
export function MedicineForm({ open, onClose }: MedicineFormProps) {
  const { addMedicine, medicines } = useMockData();
  const [form, setForm] = useState(EMPTY);

  const set = (key: keyof typeof EMPTY) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = () => {
    if (!form.name.trim() || !form.presentation.trim()) return;
    const medicine: Medicine = {
      id: `med-${Date.now()}`,
      code: `MED-${String(medicines.length + 1).padStart(3, "0")}`,
      name: form.name.trim(),
      category: form.category,
      presentation: form.presentation.trim(),
      unit: form.unit.trim() || "unidad",
      stock: Number(form.stock) || 0,
      minStock: Number(form.minStock) || 0,
      unitWeightKg: Number(form.unitWeightKg) || 0.01,
      expiryDate: form.expiryDate,
      supplier: form.supplier.trim() || "Proveedor (demo)",
      storage: "ambient",
    };
    addMedicine(medicine);
    setForm(EMPTY);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar medicamento"
      description="Formulario demostrativo — el registro vive solo en memoria del navegador."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit}>
            Registrar (demo)
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre comercial" className="sm:col-span-2">
          <Input value={form.name} onChange={set("name")} placeholder="Ej. Acetaminofén 500 mg" />
        </Field>
        <Field label="Categoría">
          <Select value={form.category} onChange={set("category")}>
            {MEDICINE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Presentación">
          <Input value={form.presentation} onChange={set("presentation")} placeholder="Ej. Caja x 30 tabletas" />
        </Field>
        <Field label="Unidad">
          <Input value={form.unit} onChange={set("unit")} placeholder="caja, frasco, bolsa…" />
        </Field>
        <Field label="Peso unitario (kg)">
          <Input type="number" step="0.001" min="0" value={form.unitWeightKg} onChange={set("unitWeightKg")} />
        </Field>
        <Field label="Cantidad disponible">
          <Input type="number" min="0" value={form.stock} onChange={set("stock")} />
        </Field>
        <Field label="Stock mínimo">
          <Input type="number" min="0" value={form.minStock} onChange={set("minStock")} />
        </Field>
        <Field label="Fecha de vencimiento">
          <Input type="date" value={form.expiryDate} onChange={set("expiryDate")} />
        </Field>
        <Field label="Proveedor">
          <Input value={form.supplier} onChange={set("supplier")} placeholder="Proveedor (demo)" />
        </Field>
      </div>
      <p className="mt-4 rounded-[3px] bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
        Los datos se guardan únicamente en el estado de la demostración. No existe
        persistencia en PostgreSQL en esta fase del proyecto.
      </p>
    </Modal>
  );
}