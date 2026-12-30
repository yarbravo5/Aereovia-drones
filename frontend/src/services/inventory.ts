/**
 * Inventory API service (Phase 3).
 *
 * Thin typed wrappers over the inventory endpoints. Stock quantities
 * change exclusively through movements, so every mutation here leaves
 * an auditable ledger entry on the backend.
 */

import api from "./api";
import type {
  ApiMedicine,
  LocationRecord,
  MovementEntry,
  MovementType,
  MedicineView,
  StockAlert,
  StockRecord,
} from "../types/api";

export interface MedicineCreatePayload {
  code: string;
  name: string;
  category: string;
  presentation: string;
  unit: string;
  unit_weight_kg: number;
  expiry_date: string;
  supplier: string;
  storage: "ambient" | "cold";
}

/** Partial medicine update; the backend keeps `code` immutable. */
export interface MedicineUpdatePayload {
  name?: string;
  category?: string;
  presentation?: string;
  unit?: string;
  unit_weight_kg?: number;
  expiry_date?: string;
  supplier?: string;
  storage?: "ambient" | "cold";
}

export interface StockCreatePayload {
  medicine_id: number;
  location_id: number;
  quantity: number;
  min_stock: number;
  reason?: string;
}

export interface MovementPayload {
  inventory_id: number;
  type: MovementType;
  /** entrada/salida: amount; ajuste: new absolute total. */
  quantity: number;
  reason?: string;
}

export async function listMedicines(): Promise<ApiMedicine[]> {
  const { data } = await api.get<ApiMedicine[]>("/inventory/medicines", {
    params: { limit: 200 },
  });
  return data;
}

export async function listStock(): Promise<StockRecord[]> {
  const { data } = await api.get<StockRecord[]>("/inventory/stock", {
    params: { limit: 500 },
  });
  return data;
}

export async function listAlerts(): Promise<StockAlert[]> {
  const { data } = await api.get<StockAlert[]>("/inventory/alerts");
  return data;
}

export async function listLocations(): Promise<LocationRecord[]> {
  const { data } = await api.get<LocationRecord[]>("/inventory/locations");
  return data;
}

export async function listMovements(params: {
  medicine_id?: number;
  inventory_id?: number;
  limit?: number;
}): Promise<MovementEntry[]> {
  const { data } = await api.get<MovementEntry[]>("/inventory/movements", {
    params,
  });
  return data;
}

export async function createMedicine(
  payload: MedicineCreatePayload,
): Promise<ApiMedicine> {
  const { data } = await api.post<ApiMedicine>("/inventory/medicines", payload);
  return data;
}

export async function updateMedicine(
  medicineId: number,
  payload: MedicineUpdatePayload,
): Promise<ApiMedicine> {
  const { data } = await api.patch<ApiMedicine>(
    `/inventory/medicines/${medicineId}`,
    payload,
  );
  return data;
}

/** Remove a medicine that has no stock records (create compensation). */
export async function deleteMedicine(medicineId: number): Promise<void> {
  await api.delete(`/inventory/medicines/${medicineId}`);
}

export async function createStock(
  payload: StockCreatePayload,
): Promise<StockRecord> {
  const { data } = await api.post<StockRecord>("/inventory/stock", payload);
  return data;
}

/** Update the min-stock threshold of one inventory record (configuration). */
export async function updateStockThreshold(
  inventoryId: number,
  minStock: number,
): Promise<StockRecord> {
  const { data } = await api.patch<StockRecord>(`/inventory/stock/${inventoryId}`, {
    min_stock: minStock,
  });
  return data;
}

export async function createMovement(
  payload: MovementPayload,
): Promise<MovementEntry> {
  const { data } = await api.post<MovementEntry>("/inventory/movements", payload);
  return data;
}

/** Aggregate stock records per medicine into the catalog view model. */
export function mergeMedicineStock(
  medicines: ApiMedicine[],
  stock: StockRecord[],
): MedicineView[] {
  return medicines.map((medicine) => {
    const records = stock.filter((s) => s.medicine_id === medicine.id);
    const quantity = records.reduce((total, s) => total + s.quantity, 0);
    const minStock = records.reduce((total, s) => total + s.min_stock, 0);
    return {
      id: medicine.id,
      code: medicine.code,
      name: medicine.name,
      category: medicine.category,
      presentation: medicine.presentation,
      unit: medicine.unit,
      stock: quantity,
      minStock,
      unitWeightKg: Number(medicine.unit_weight_kg),
      expiryDate: medicine.expiry_date,
      supplier: medicine.supplier,
      storage: medicine.storage,
    };
  });
}

/** Numeric id of the origin warehouse used for initial stock creation. */
export async function resolveOriginLocationId(): Promise<number> {
  const locations = await listLocations();
  const origin = locations.find((l) => l.type === "origen") ?? locations[0];
  if (!origin) {
    throw new Error("No hay ubicaciones registradas (ejecuta el seed).");
  }
  return origin.id;
}