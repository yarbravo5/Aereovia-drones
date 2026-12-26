import { useState } from "react";
import type { ChangeEvent } from "react";
import type { Aircraft, AircraftType } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { formatNumber } from "../../utils/format";
import { Button } from "../ui/Button";
import { Field, Input, Select, Textarea } from "../ui/Input";
import { Modal } from "../ui/Modal";

const TYPES: { value: AircraftType; label: string }[] = [
  { value: "multirotor", label: "Multirotor" },
  { value: "fixed_wing", label: "Ala fija" },
  { value: "vtol_hybrid", label: "Híbrido VTOL" },
];

/** Visual form to register a demo aircraft. Updates in-memory state only. */
export function AircraftForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addAircraft, aircraft } = useMockData();
  const [form, setForm] = useState({
    code: "",
    model: "",
    type: "multirotor" as AircraftType,
    cruiseSpeedKmh: "80",
    autonomyMin: "60",
    payloadKg: "4",
    batteryWh: "1500",
    notes: "",
  });

  const set =
    (key: keyof typeof form) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = () => {
    if (!form.code.trim() || !form.model.trim()) return;
    const newAircraft: Aircraft = {
      id: `acr-${Date.now()}`,
      code: form.code.trim().toUpperCase(),
      model: `${form.model.trim()} (demo)`,
      type: form.type,
      cruiseSpeedKmh: Number(form.cruiseSpeedKmh) || 1,
      autonomyMin: Number(form.autonomyMin) || 1,
      payloadKg: Number(form.payloadKg) || 0.5,
      batteryWh: Number(form.batteryWh) || 100,
      status: "available",
      notes: form.notes.trim() || undefined,
    };
    addAircraft(newAircraft);
    setForm((f) => ({ ...f, code: "", model: "", notes: "" }));
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar aeronave"
      description="Formulario demostrativo — la aeronave vive solo en memoria del navegador."
      size="lg"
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
        <Field label="Código de la flota">
          <Input value={form.code} onChange={set("code")} placeholder={`Ej. AE-${String(aircraft.length + 1).padStart(2, "0")}`} />
        </Field>
        <Field label="Modelo">
          <Input value={form.model} onChange={set("model")} placeholder="Ej. Aerolink H60" />
        </Field>
        <Field label="Tipo">
          <Select value={form.type} onChange={set("type")}>
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Velocidad de crucero (km/h)">
          <Input type="number" min="1" value={form.cruiseSpeedKmh} onChange={set("cruiseSpeedKmh")} />
        </Field>
        <Field label="Autonomía (min)">
          <Input type="number" min="1" value={form.autonomyMin} onChange={set("autonomyMin")} />
        </Field>
        <Field label="Capacidad de carga (kg)">
          <Input type="number" min="0.1" step="0.1" value={form.payloadKg} onChange={set("payloadKg")} />
        </Field>
        <Field label="Batería (Wh)">
          <Input type="number" min="1" value={form.batteryWh} onChange={set("batteryWh")} />
        </Field>
        <Field label="Notas" className="sm:col-span-2">
          <Textarea value={form.notes} onChange={set("notes")} placeholder="Observaciones técnicas (opcional)…" />
        </Field>
      </div>
      <p className="mt-4 rounded-[3px] bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
        Modelo y especificaciones ficticios para la demostración. No representan
        aeronaves reales ni capacidades certificadas.
      </p>
    </Modal>
  );
}

export function formatSpecs(a: Aircraft) {
  return `${formatNumber(a.cruiseSpeedKmh)} km/h · ${a.autonomyMin} min · ${a.payloadKg} kg`;
}