import type { RequestStatus, SupplyRequest } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { REQUEST_PRIORITY, REQUEST_STATUS } from "../../utils/statusMaps";
import { formatDateTime, formatWeight } from "../../utils/format";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { StatusBadge } from "../ui/Badge";
import { EmptyRow, Table, TBody, TD, THead, TR } from "../ui/Table";

/**
 * Status transitions available in the demo workflow.
 * Each transition only updates the in-memory mock state.
 */
const TRANSITIONS: Partial<Record<RequestStatus, { next: RequestStatus; label: string; variant: "primary" | "secondary" | "danger" | "outline" }[]>> = {
  pending: [
    { next: "approved", label: "Aprobar", variant: "primary" },
    { next: "cancelled", label: "Cancelar", variant: "danger" },
  ],
  approved: [
    { next: "planning", label: "Enviar a planificación", variant: "primary" },
    { next: "cancelled", label: "Cancelar", variant: "danger" },
  ],
  planning: [
    { next: "in_transit", label: "Despachar (transporte simulado)", variant: "secondary" },
    { next: "cancelled", label: "Cancelar", variant: "danger" },
  ],
  in_transit: [
    { next: "received", label: "Registrar recepción", variant: "primary" },
  ],
};

/** Detail modal for a supply request with demo status transitions. */
export function RequestDetail({
  request,
  onClose,
}: {
  request: SupplyRequest | null;
  onClose: () => void;
}) {
  const { setRequestStatus } = useMockData();
  if (!request) return null;

  const totalQty = request.items.reduce((acc, it) => acc + it.quantity, 0);
  const totalWeight = request.items.reduce((acc, it) => acc + it.quantity * it.unitWeightKg, 0);
  const transitions = TRANSITIONS[request.status] ?? [];

  return (
    <Modal
      open={!!request}
      onClose={onClose}
      title={`Solicitud ${request.code}`}
      description={`Registrada por ${request.createdBy}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          {transitions.map((tr) => (
            <Button
              key={tr.next}
              variant={tr.variant}
              onClick={() => setRequestStatus(request.id, tr.next)}
            >
              {tr.label}
            </Button>
          ))}
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge config={REQUEST_STATUS[request.status]} />
        <StatusBadge config={REQUEST_PRIORITY[request.priority]} dot={false} />
        <span className="text-xs text-ink-soft">{formatDateTime(request.createdAt)}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Medicamentos</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{request.items.length}</p>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Unidades totales</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{totalQty}</p>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Peso estimado</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{formatWeight(totalWeight)}</p>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Destino</p>
          <p className="mt-0.5 text-sm font-bold text-ink">Hospital de Nazareth</p>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-[4px] border border-line">
        <Table>
          <THead columns={["Código", "Medicamento", "Cantidad", "Peso subtotal"]} />
          <TBody>
            {request.items.map((it) => (
              <TR key={it.medicineId}>
                <TD className="font-mono text-xs text-ink-soft">{it.medicineCode}</TD>
                <TD className="font-medium text-ink">{it.medicineName}</TD>
                <TD className="text-ink-soft">{it.quantity}</TD>
                <TD className="text-ink-soft">{formatWeight(it.quantity * it.unitWeightKg)}</TD>
              </TR>
            ))}
            {request.items.length === 0 ? (
              <EmptyRow colSpan={4} message="Solicitud sin ítems." />
            ) : null}
          </TBody>
        </Table>
      </div>

      {request.notes ? (
        <p className="mt-4 rounded-[3px] bg-canvas p-3 text-xs leading-relaxed text-ink-soft">
          <strong className="text-ink">Notas:</strong> {request.notes}
        </p>
      ) : null}

      <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
        Las transiciones de estado son demostrativas y solo modifican la memoria del
        navegador. La persistencia y la validación de negocio se implementarán en fases
        posteriores (ver docs/development/roadmap.md).
      </p>
    </Modal>
  );
}