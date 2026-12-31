/**
 * Supply requests API service (Phase 4 frontend integration).
 *
 * Thin typed wrappers over the requests endpoints plus the projection
 * from the API contract (Spanish lifecycle values, snake_case) onto the
 * existing view model (English statuses, camelCase) so the v3 UI keeps
 * its status maps and design untouched.
 *
 * State transitions are validated by the backend state machine (409 for
 * invalid moves) and gated per role; every change lands in the audited
 * status history (GET /requests/{id}/history).
 */

import api from "./api";
import type {
  ApiRequestHistoryEntry,
  ApiRequestStatus,
  ApiSupplyRequest,
} from "../types/api";
import type { RequestPriority, RequestStatus, SupplyRequest } from "../types";

/** API lifecycle value -> UI status key used by statusMaps. */
export const apiStatusToUi: Record<ApiRequestStatus, RequestStatus> = {
  pendiente: "pending",
  aprobada: "approved",
  en_planificacion: "planning",
  en_transporte: "in_transit",
  recibida: "received",
  cancelada: "cancelled",
};

/** UI status key -> API lifecycle value (transitions payload). */
export const UI_TO_API_STATUS: Record<RequestStatus, ApiRequestStatus> = {
  pending: "pendiente",
  approved: "aprobada",
  planning: "en_planificacion",
  in_transit: "en_transporte",
  received: "recibida",
  cancelled: "cancelada",
};

export interface RequestCreatePayload {
  destination_id: number;
  /** Same values as the API contract (low/medium/high/urgent). */
  priority: RequestPriority;
  items: { medicine_id: number; quantity: number }[];
  notes?: string;
}

export interface TransitionPayload {
  to_status: ApiRequestStatus;
  notes?: string;
}

/** Project the API contract onto the existing SupplyRequest view model. */
export function toRequestView(request: ApiSupplyRequest): SupplyRequest {
  return {
    id: String(request.id),
    code: request.code,
    createdAt: request.created_at,
    createdBy: request.requester_email,
    priority: request.priority,
    status: apiStatusToUi[request.status],
    items: request.items.map((item) => ({
      medicineId: String(item.medicine_id),
      medicineCode: item.medicine_code,
      medicineName: item.medicine_name,
      quantity: item.quantity,
      unitWeightKg: Number(item.unit_weight_kg),
    })),
    destinationId: String(request.destination_id),
    destinationName: request.destination_name,
    notes: request.notes ?? undefined,
  };
}

export async function listRequests(): Promise<SupplyRequest[]> {
  const { data } = await api.get<ApiSupplyRequest[]>("/requests", {
    params: { limit: 200 },
  });
  return data.map(toRequestView);
}

export async function createRequest(
  payload: RequestCreatePayload,
): Promise<SupplyRequest> {
  const { data } = await api.post<ApiSupplyRequest>("/requests", payload);
  return toRequestView(data);
}

export async function transitionRequest(
  requestId: number,
  payload: TransitionPayload,
): Promise<SupplyRequest> {
  const { data } = await api.post<ApiSupplyRequest>(
    `/requests/${requestId}/transitions`,
    payload,
  );
  return toRequestView(data);
}

export async function listRequestHistory(
  requestId: number,
): Promise<ApiRequestHistoryEntry[]> {
  const { data } = await api.get<ApiRequestHistoryEntry[]>(
    `/requests/${requestId}/history`,
  );
  return data;
}