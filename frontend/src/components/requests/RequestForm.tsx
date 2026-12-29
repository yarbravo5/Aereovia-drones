import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { RequestPriority, SupplyRequest } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { DESTINATION_LOCATION } from "../../mocks/locations";
import { REQUEST_PRIORITY } from "../../utils/statusMaps";
import { formatWeight } from "../../utils/format";
import { Button } from "../ui/Button";
import { Field, Input, Select, Textarea } from "../ui/Input";
import { Modal } from "../ui/Modal";

interface RequestFormProps {
  open: boolean;
  onClose: () => void;
}

interface DraftItem {
  medicineId: string;
  quantity: string;
}

const RESPONSIBLES = [
  "Dra. Laura Gómez (Hospital Nazareth)",
  "Sandra Villalba (Almacén origen)",
  "Camilo Reyes (Planificación)",
];

/** Visual form to create a demo supply request. Updates in-memory state only. */
export function RequestForm({ open, onClose }: RequestFormProps) {
  const { medicines, requests, addRequest } = useMockData();
  const [createdBy, setCreatedBy] = useState(RESPONSIBLES[0]);
  const [priority, setPriority] = useState<RequestPriority>("medium");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([{ medicineId: medicines[0]?.id ?? "", quantity: "10" }]);

  const totalWeight = items.reduce((acc, it) => {
    const med = medicines.find((m) => m.id === it.medicineId);
    return acc + (med ? med.unitWeightKg * (Number(it.quantity) || 0) : 0);
  }, 0);

  const setItem = (index: number, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const handleSubmit = () => {
    const validItems = items.filter((it) => it.medicineId && Number(it.quantity) > 0);
    if (validItems.length === 0) return;

    const request: SupplyRequest = {
      id: `req-${Date.now()}`,
      code: `SOL-2026-${String(89 + requests.length).padStart(3, "0")}`,
      createdAt: new Date().toISOString(),
      createdBy,
      priority,
      status: "pending",
      items: validItems.map((it) => {
        const med = medicines.find((m) => m.id === it.medicineId)!;
        return {
          medicineId: med.id,
          medicineCode: med.code,
          medicineName: med.name,
          quantity: Number(it.quantity),
          unitWeightKg: med.unitWeightKg,
        };
      }),
      destinationId: DESTINATION_LOCATION.id,
      notes: notes.trim() || undefined,
    };
    addRequest(request);
    setItems([{ medicineId: medicines[0]?.id ?? "", quantity: "10" }]);
    setNotes("");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva solicitud de abastecimiento"
      description="Formulario demostrativo — la solicitud vive solo en memoria del navegador."
      size="lg"
      footer={
        <>
          <span className="mr-auto text-xs text-ink-soft">
            Carga estimada: <strong className="text-ink">{formatWeight(totalWeight)}</strong>
          </span>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit}>
            Crear solicitud (demo)
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Responsable">
          <Select value={createdBy} onChange={(e) => setCreatedBy(e.target.value)}>
            {RESPONSIBLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Prioridad">
          <Select value={priority} onChange={(e) => setPriority(e.target.value as RequestPriority)}>
            {(["low", "medium", "high", "urgent"] as RequestPriority[]).map((p) => (
              <option key={p} value={p}>
                {REQUEST_PRIORITY[p].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Destino" className="sm:col-span-2" hint="Escenario fijo del prototipo.">
          <Input value={DESTINATION_LOCATION.name} disabled readOnly />
        </Field>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
            Medicamentos solicitados
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setItems((prev) => [...prev, { medicineId: medicines[0]?.id ?? "", quantity: "10" }])}
          >
            <Plus size={13} />
            Agregar
          </Button>
        </div>
        <div className="space-y-2">
          {items.map((it, index) => (
            <div key={index} className="flex items-center gap-2">
              <Select
                value={it.medicineId}
                onChange={(e) => setItem(index, { medicineId: e.target.value })}
                className="flex-1"
              >
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} · {m.name}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                min="1"
                value={it.quantity}
                onChange={(e) => setItem(index, { quantity: e.target.value })}
                className="w-24"
                aria-label="Cantidad"
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Quitar"
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                disabled={items.length === 1}
              >
                <Trash2 size={14} className="text-danger" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <Field label="Notas" className="mt-4">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observaciones de la solicitud (opcional)…" />
      </Field>

      <p className="mt-4 rounded-[3px] bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
        Los datos se guardan únicamente en el estado de la demostración. No existe
        persistencia en PostgreSQL en esta fase del proyecto.
      </p>
    </Modal>
  );
}