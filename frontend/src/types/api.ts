/**
 * API contract types (Phase 3 integration).
 *
 * These mirror the backend response schemas exactly (snake_case, as
 * serialized by FastAPI). See backend/app/modules/inventory/schemas.py
 * and backend/app/modules/auth/schemas.py.
 */

export type MovementType = "entrada" | "salida" | "ajuste";
export type StorageKind = "ambient" | "cold";
export type AlertStatus = "low" | "out_of_stock";

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  role: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface ApiMedicine {
  id: number;
  code: string;
  name: string;
  category: string;
  presentation: string;
  unit: string;
  unit_weight_kg: number;
  expiry_date: string;
  supplier: string;
  storage: StorageKind;
}

export interface LocationRecord {
  id: number;
  name: string;
  type: string;
  description: string | null;
}

export interface StockRecord {
  id: number;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  location_id: number;
  location_name: string;
  quantity: number;
  min_stock: number;
  is_low: boolean;
}

export interface MovementEntry {
  id: number;
  inventory_id: number;
  medicine_id: number;
  medicine_code: string;
  location_name: string;
  user_id: number;
  user_email: string;
  type: MovementType;
  /** Signed delta applied to the stock (entrada +, salida -). */
  quantity: number;
  reason: string | null;
  created_at: string;
}

export interface StockAlert {
  inventory_id: number;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  location_id: number;
  location_name: string;
  quantity: number;
  min_stock: number;
  status: AlertStatus;
}

/** Catalog medicine merged with its aggregated stock levels. */
export interface MedicineView {
  id: number;
  code: string;
  name: string;
  category: string;
  presentation: string;
  unit: string;
  stock: number;
  minStock: number;
  unitWeightKg: number;
  expiryDate: string;
  supplier: string;
  storage: StorageKind;
}

// ---------------------------------------------------------------- requests

/** Backend lifecycle values (docs/database/entity-relationship.md). */
export type ApiRequestStatus =
  | "pendiente"
  | "aprobada"
  | "en_planificacion"
  | "en_transporte"
  | "recibida"
  | "cancelada";

export type ApiRequestPriority = "low" | "medium" | "high" | "urgent";

export interface ApiRequestItem {
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  quantity: number;
  unit_weight_kg: number;
}

export interface ApiSupplyRequest {
  id: number;
  code: string;
  created_at: string;
  updated_at: string;
  requester_id: number;
  requester_email: string;
  destination_id: number;
  destination_name: string;
  priority: ApiRequestPriority;
  status: ApiRequestStatus;
  notes: string | null;
  items: ApiRequestItem[];
}

/** Status history entry; from_status is null only for the creation event. */
export interface ApiRequestHistoryEntry {
  id: number;
  from_status: ApiRequestStatus | null;
  to_status: ApiRequestStatus;
  user_id: number;
  user_email: string;
  notes: string | null;
  created_at: string;
}