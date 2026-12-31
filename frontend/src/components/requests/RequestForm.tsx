import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { ApiMedicine, LocationRecord } from "../../types/api";
import type { RequestPriority } from "../../types";
import { createRequest } from "../../services/requests";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { apiErrorMessage } from "../../utils/apiErrors";
import { REQUEST_PRIORITY } from "../../utils/statusMaps";
import { formatWeight } from "../../utils/format";
import { Button } from "../ui/Button";
import { Field, Input, Select, Textarea } from "../ui/Input";
import { Modal } from "../ui/Modal";

interface RequestFormProps {
  open: boolean;
  onClose: () => void;
  /** Reload the page data after a successful registration. */
  onCreated: () => void;
  /** Catalog medicines available for the items (from the API). */
  medicines: ApiMedicine[];
  /** Seeded delivery points (type "destino"). */
  destinations: LocationRecord[];
}

interface DraftItem {
  medicineId: string;
  quantity: string;
}

/**
 * Register a supply request against the real API: POST /requests with
 * the authenticated caller as the requester (never part of the payload),
 * the seeded destination and items validated against the catalog.
 */
export function RequestForm({
  open,
  onClose,
  onCreated,
  medicines,
  destinations,
}: RequestFormProps) {
  const { user } = useAuth();
  const [priority, setPriority] = useState<RequestPriority>("medium");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { toastError } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const destination = destinations[0] ?? null;

  // Re-seed the draft every time the modal opens; medicines may resolve
  // after the first open (page fetch), hence the dependency.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setNotes("");
    setPriority("medium");
    setItems(
      medicines.length > 0
        ? [{ medicineId: String(medicines[0].id), quantity: "10" }]
        : [],
    );
  }, [open, medicines]);

  const totalWeight = items.reduce((acc, it) => {
    const med = medicines.find((m) => String(m.id) === it.medicineId);
    return acc + (med ? Number(med.unit_weight_kg) * (Number(it.quantity) || 0) : 0);
  }, 0);

  const setItem = (index: number, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const setPriorityEvent = (e: ChangeEvent<HTMLSelectElement>) =>
    setPriority(e.target.value as RequestPriority);

  const validItems = items.filter(
    (it) => it.medicineId !== "" && Number(it.quantity) > 0,
  );
  const valid =
    validItems.length > 0 && destination !== null && medicines.length > 0;

  const handleSubmit = async () => {
    if (submitting || !valid || destination === null) return;
    const selectedIds = validItems.map((it) => it.medicineId);
    if (new Set(selectedIds).size !== selectedIds.length) {
      setError("Cada medicamento solo puede aparecer una vez en la solicitud.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await createRequest({
        destination_id: destination.id,
        priority,
        items: validItems.map((it) => ({
          medicine_id: Number(it.medicineId),
          quantity: Number(it.quantity),
        })),
        notes: notes.trim() || undefined,
      });
      onCreated();
      onClose();
    } catch (err) {
      const message = apiErrorMessage(err, "No se pudo registrar la solicitud.");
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
      title="Nueva solicitud de abastecimiento"
      description="La solicitud persiste en PostgreSQL y abre su historial de estados."
      size="lg"
      footer={
        <>
          <span className="mr-auto text-xs text-ink-soft">
            Carga estimada: <strong className="text-ink">{formatWeight(totalWeight)}</strong>
          </span>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => void handleSubmit()}
            disabled={submitting || !valid}
          >
            {submitting ? "Registrando\u2026" : "Crear solicitud"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Solicitante" hint={"Registrado desde tu sesi\u00f3n (JWT)."}>
          <Input
            value={user ? `${user.full_name} (${user.email})` : ""}
            disabled
            readOnly
          />
        </Field>
        <Field label="Prioridad">
          <Select value={priority} onChange={setPriorityEvent}>
            {(["low", "medium", "high", "urgent"] as RequestPriority[]).map((p) => (
              <option key={p} value={p}>
                {REQUEST_PRIORITY[p].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Destino"
          className="sm:col-span-2"
          hint={destination === null ? "Sin destino configurado (ejecuta el seed)." : undefined}
        >
          <Input value={destination?.name ?? ""} disabled readOnly />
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
            disabled={medicines.length === 0}
            onClick={() =>
              setItems((prev) => [
                ...prev,
                { medicineId: String(medicines[0]?.id ?? ""), quantity: "10" },
              ])
            }
          >
            <Plus size={13} />
            Agregar
          </Button>
        </div>
        {medicines.length === 0 ? (
          <p className="rounded-[3px] bg-canvas px-3 py-2 text-[11px] text-ink-soft">
            {"No hay medicamentos en el cat\u00e1logo (o fall\u00f3 la carga). Recarga la p\u00e1gina e int\u00e9ntalo de nuevo."}
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((it, index) => (
              <div key={index} className="flex items-center gap-2">
                <Select
                  value={it.medicineId}
                  onChange={(e) => setItem(index, { medicineId: e.target.value })}
                  className="flex-1"
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.code}{" \u00b7 "}{m.name}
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
        )}
      </div>

      <Field label="Notas" className="mt-4">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={"Observaciones de la solicitud (opcional)\u2026"} />
      </Field>

      {error ? (
        <p className="mt-4 rounded-[3px] bg-red-50 px-3 py-2 text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      <p className="mt-4 rounded-[3px] bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
        {"La solicitud se registra con estado Pendiente y queda disponible para el flujo aprobado por el backend: aprobaci\u00f3n, planificaci\u00f3n, transporte y recepci\u00f3n, con historial auditable."}
      </p>
    </Modal>
  );
}