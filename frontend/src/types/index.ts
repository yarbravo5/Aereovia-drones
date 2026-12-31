/**
 * Domain types for the Aereovia prototype.
 * These types mirror the future API contracts (see backend/app/modules/*).
 * All data handled by the prototype is DEMO DATA only.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export type LocationKind = "origin" | "destination";

export interface ScenarioLocation {
  id: string;
  name: string;
  shortName: string;
  description: string;
  kind: LocationKind;
  lat: number;
  lng: number;
  /** Provenance of the coordinates (verification source or configuration note). */
  source: string;
}

export type StockStatus = "ok" | "low" | "out";

export interface Medicine {
  id: string;
  code: string;
  name: string;
  category: string;
  presentation: string;
  unit: string;
  stock: number;
  minStock: number;
  /** Approximate weight in kg of one sale unit (used for payload estimation). */
  unitWeightKg: number;
  expiryDate: string;
  supplier: string;
  storage: "ambient" | "cold";
}

export type RequestStatus =
  | "pending"
  | "approved"
  | "planning"
  | "in_transit"
  | "received"
  | "cancelled";

export type RequestPriority = "low" | "medium" | "high" | "urgent";

export interface RequestItem {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  quantity: number;
  unitWeightKg: number;
}

export interface SupplyRequest {
  id: string;
  code: string;
  createdAt: string;
  createdBy: string;
  priority: RequestPriority;
  status: RequestStatus;
  items: RequestItem[];
  destinationId: string;
  destinationName?: string;
  notes?: string;
}

export type AircraftType = "multirotor" | "fixed_wing" | "vtol_hybrid";

export type AircraftStatus = "available" | "on_mission" | "maintenance" | "retired";

export interface Aircraft {
  id: string;
  code: string;
  model: string;
  type: AircraftType;
  /** Cruise speed in km/h used for estimations. */
  cruiseSpeedKmh: number;
  /** Maximum flight time in minutes at cruise speed. */
  autonomyMin: number;
  /** Maximum payload in kg. */
  payloadKg: number;
  /** Battery capacity in Wh (reference for consumption estimation). */
  batteryWh: number;
  status: AircraftStatus;
  notes?: string;
}

export type MissionStatus = "planned" | "in_progress" | "completed" | "cancelled";

export interface Mission {
  id: string;
  code: string;
  requestId: string;
  requestCode: string;
  aircraftId: string;
  aircraftModel: string;
  routeId: string;
  routeLabel: string;
  createdAt: string;
  status: MissionStatus;
  distanceKm: number;
  durationMin: number;
  payloadKg: number;
}

export interface ActivityItem {
  id: string;
  time: string;
  title: string;
  description: string;
  kind: "info" | "success" | "warning" | "danger";
}

export type UserRole = "admin" | "planner" | "warehouse" | "auditor" | "requester";

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export interface Notification {
  id: string;
  title: string;
  description: string;
  time: string;
  kind: "info" | "success" | "warning" | "danger";
}