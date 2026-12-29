import type { Aircraft } from "../types";

/**
 * DEMO DATA — fictional aircraft models and specifications.
 * Names and figures are illustrative and clearly marked as demonstration data.
 */
export const AIRCRAFT: Aircraft[] = [
  {
    id: "acr-001",
    code: "AE-01",
    model: "Aerolink H40 (demo)",
    type: "vtol_hybrid",
    cruiseSpeedKmh: 95,
    autonomyMin: 75,
    payloadKg: 5.0,
    batteryWh: 1600,
    status: "on_mission",
    notes: "Referencia de largo alcance para el corredor El Tunal → Nazareth.",
  },
  {
    id: "acr-002",
    code: "AE-02",
    model: "SkyCarrier X2 (demo)",
    type: "vtol_hybrid",
    cruiseSpeedKmh: 110,
    autonomyMin: 90,
    payloadKg: 3.5,
    batteryWh: 1800,
    status: "available",
    notes: "Velocidad de crucero alta para cargas ligeras urgentes.",
  },
  {
    id: "acr-003",
    code: "AE-03",
    model: "QuadLogix Q4-20 (demo)",
    type: "multirotor",
    cruiseSpeedKmh: 60,
    autonomyMin: 35,
    payloadKg: 2.0,
    batteryWh: 900,
    status: "available",
    notes: "Multirotor de corto alcance para pruebas locales.",
  },
  {
    id: "acr-004",
    code: "AE-04",
    model: "WingFreight W1 (demo)",
    type: "fixed_wing",
    cruiseSpeedKmh: 120,
    autonomyMin: 110,
    payloadKg: 4.5,
    batteryWh: 2000,
    status: "maintenance",
    notes: "En mantenimiento programado de propulsión.",
  },
  {
    id: "acr-005",
    code: "AE-05",
    model: "QuadLogix Q6-40 (demo)",
    type: "multirotor",
    cruiseSpeedKmh: 55,
    autonomyMin: 40,
    payloadKg: 6.0,
    batteryWh: 1200,
    status: "available",
    notes: "Alta capacidad de carga, autonomía limitada.",
  },
];