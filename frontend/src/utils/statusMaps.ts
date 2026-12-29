import type {
  AircraftStatus,
  MissionStatus,
  RequestPriority,
  RequestStatus,
  StockStatus,
} from "../types";

export type BadgeTone = "neutral" | "info" | "accent" | "success" | "warning" | "danger" | "violet";

export interface StatusConfig {
  label: string;
  tone: BadgeTone;
}

export const REQUEST_STATUS: Record<RequestStatus, StatusConfig> = {
  pending: { label: "Pendiente", tone: "warning" },
  approved: { label: "Aprobada", tone: "info" },
  planning: { label: "En planificación", tone: "violet" },
  in_transit: { label: "En transporte simulado", tone: "accent" },
  received: { label: "Recibida", tone: "success" },
  cancelled: { label: "Cancelada", tone: "danger" },
};

export const MISSION_STATUS: Record<MissionStatus, StatusConfig> = {
  planned: { label: "Planificada", tone: "warning" },
  in_progress: { label: "En curso", tone: "accent" },
  completed: { label: "Completada", tone: "success" },
  cancelled: { label: "Cancelada", tone: "danger" },
};

export const AIRCRAFT_STATUS: Record<AircraftStatus, StatusConfig> = {
  available: { label: "Disponible", tone: "success" },
  on_mission: { label: "En misión", tone: "info" },
  maintenance: { label: "Mantenimiento", tone: "warning" },
  retired: { label: "Retirada", tone: "neutral" },
};

export const STOCK_STATUS: Record<StockStatus, StatusConfig> = {
  ok: { label: "Suficiente", tone: "success" },
  low: { label: "Stock bajo", tone: "warning" },
  out: { label: "Agotado", tone: "danger" },
};

export const REQUEST_PRIORITY: Record<RequestPriority, StatusConfig> = {
  low: { label: "Baja", tone: "neutral" },
  medium: { label: "Media", tone: "info" },
  high: { label: "Alta", tone: "warning" },
  urgent: { label: "Urgente", tone: "danger" },
};

export const AIRCRAFT_TYPE_LABEL: Record<string, string> = {
  multirotor: "Multirotor",
  fixed_wing: "Ala fija",
  vtol_hybrid: "Híbrido VTOL",
};

export function stockStatusOf(stock: number, minStock: number): StockStatus {
  if (stock <= 0) return "out";
  if (stock <= minStock) return "low";
  return "ok";
}