import { useCallback, useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";
import type { ApiRequestHistoryEntry, ApiRequestStatus } from "../../types/api";
import type { RequestStatus, SupplyRequest } from "../../types";
import {
  apiStatusToUi,
  listRequestHistory,
  transitionRequest,
  UI_TO_API_STATUS,
} from "../../services/requests";
import { useAuth } from "../../contexts/AuthContext";
import { canTransitionRequest } from "../../utils/permissions";
import { useToast } from "../../contexts/ToastContext";
import { apiErrorMessage } from "../../utils/apiErrors";
import { REQUEST_PRIORITY, REQUEST_STATUS } from "../../utils/statusMaps";
import { formatDateTime, formatWeight } from "../../utils/format";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { StatusBadge } from "../ui/Badge";
import { EmptyRow, Table, TBody, TD, THead, TR } from "../ui/Table";

/**
 * Status transitions offered by the workflow; each one calls
 * POST /requests/{id}/transitions, where the backend validates the move
 * (409 for invalid transitions) and appends the audited history entry.
 */
const TRANSITIONS: Partial<Record<RequestStatus, { next: RequestStatus; label: string; variant: "primary" | "secondary" | "danger" | "outline" }[]>> = {
  pending: [
    { next: "approved", label: "Aprobar", variant: "primary" },
    { next: "cancelled", label: "Cancelar", variant: "danger" },
  ],
  approved: [
    { next: "planning", label: "Enviar a planificaci\u00f3n", variant: "primary" },
    { next: "cancelled", label: "Cancelar", variant: "danger" },
  ],
  planning: [
    { next: "in_transit", label: "Despachar (transporte simulado)", variant: "secondary" },
    { next: "cancelled", label: "Cancelar", variant: "danger" },
  ],
  in_transit: [
    { next: "received", label: "Registrar recepci\u00f3n", variant: "primary" },
    { next: "cancelled", label: "Cancelar", variant: "danger" },
  ],
};

const HISTORY_TONE: Record<ApiRequestStatus, string> = {
  pendiente: "bg-warning-soft text-warning",
  aprobada: "bg-blue-100 text-blue-700",
  en_planificacion: "bg-violet-100 text-violet-700",
  en_transporte: "bg-accent-soft text-accent",
  recibida: "bg-success-soft text-success",
  cancelada: "bg-danger-soft text-danger",
};

/** Detail modal: request data plus persistent, role-gated transitions. */
export function RequestDetail({
  request,
  onClose,
  onChanged,
}: {
  request: SupplyRequest | null;
  onClose: () => void;
  /** Reload the page data after a successful transition. */
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toastError } = useToast();
  const [history, setHistory] = useState<ApiRequestHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const requestId = request !== null ? Number(request.id) : null;

  const loadHistory = useCallback(async () => {
    if (requestId === null) return;
    setLoadingHistory(true);
    try {
      setHistory(await listRequestHistory(requestId));
    } catch (err) {
      const message = apiErrorMessage(err, "No se pudo cargar el historial.");
      setError(message);
      toastError(message);
    } finally {
      setLoadingHistory(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  if (request === null) return null;

  const totalQty = request.items.reduce((acc, it) => acc + it.quantity, 0);
  const totalWeight = request.items.reduce((acc, it) => acc + it.quantity * it.unitWeightKg, 0);
  const transitions = (TRANSITIONS[request.status] ?? []).filter((tr) =>
    canTransitionRequest(user, tr.next, request.createdBy),
  );

  const applyTransition = async (next: RequestStatus) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await transitionRequest(Number(request.id), {
        to_status: UI_TO_API_STATUS[next],
      });
      await loadHistory();
      onChanged();
    } catch (err) {
      const message = apiErrorMessage(err, "No se pudo actualizar el estado.");
      setError(message);
      toastError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!request}
      onClose={onClose}
      title={`Solicitud ${request.code}`}
      description={`Registrada por ${request.createdBy}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cerrar
          </Button>
          {transitions.map((tr) => (
            <Button
              key={tr.next}
              variant={tr.variant}
              disabled={busy}
              onClick={() => void applyTransition(tr.next)}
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
          <p className="mt-0.5 text-sm font-bold text-ink">
            {request.destinationName ?? "Hospital de Nazareth"}
          </p>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-[4px] border border-line">
        <Table>
          <THead columns={["C\u00f3digo", "Medicamento", "Cantidad", "Peso subtotal"]} />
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
              <EmptyRow colSpan={4} message={"Solicitud sin \u00edtems."} />
            ) : null}
          </TBody>
        </Table>
      </div>

      {request.notes ? (
        <p className="mt-4 rounded-[3px] bg-canvas p-3 text-xs leading-relaxed text-ink-soft">
          <strong className="text-ink">Notas:</strong> {request.notes}
        </p>
      ) : null}

      <div className="mt-5 rounded-[3px] border border-line">
        <p className="flex items-center gap-1.5 border-b border-line px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
          <ClipboardList size={12} />
          {"Historial de estados (auditor\u00eda)"}
        </p>
        {loadingHistory ? (
          <p className="px-3 py-4 text-[11px] text-ink-soft">{"Cargando historial\u2026"}</p>
        ) : history.length === 0 && error === null ? (
          <p className="px-3 py-4 text-[11px] text-ink-soft">Sin transiciones registradas.</p>
        ) : (
          <ul className="max-h-56 overflow-y-auto">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-3 border-b border-line/50 px-3 py-2 last:border-0"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${HISTORY_TONE[entry.to_status] ?? ""}`}>
                    {REQUEST_STATUS[apiStatusToUi[entry.to_status]].label}
                  </span>
                  <span className="truncate text-[11px] text-ink-soft">
                    {entry.from_status === null
                      ? "Solicitud creada"
                      : `De ${REQUEST_STATUS[apiStatusToUi[entry.from_status]].label}`}
                    {entry.notes ? ` \u00b7 ${entry.notes}` : ""}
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

      <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
        {"Las transiciones se validan en el backend (409 si el movimiento no es v\u00e1lido) y cada cambio queda registrado en el historial de auditor\u00eda."}
      </p>
    </Modal>
  );
}