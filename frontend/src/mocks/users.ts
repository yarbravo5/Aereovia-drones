import type { ActivityItem, Notification, SystemUser } from "../types";

/** DEMO DATA — recent operation activity for the dashboard. */
export const RECENT_ACTIVITIES: ActivityItem[] = [
  {
    id: "act-001",
    time: "2026-12-25T10:31:00",
    title: "Misión MIS-2026-109 en curso",
    description: "Transporte simulado iniciado con la aeronave AE-01 hacia el Hospital de Nazareth.",
    kind: "info",
  },
  {
    id: "act-002",
    time: "2026-12-24T14:12:00",
    title: "Solicitud SOL-2026-087 registrada",
    description: "Dra. Laura Gómez registró una nueva necesidad de abastecimiento (media).",
    kind: "info",
  },
  {
    id: "act-003",
    time: "2026-12-23T09:00:00",
    title: "Stock crítico: Omeprazol 20 mg",
    description: "El medicamento MED-008 se encuentra agotado en el inventario simulado.",
    kind: "danger",
  },
  {
    id: "act-004",
    time: "2026-12-22T16:45:00",
    title: "Aeronave AE-04 en mantenimiento",
    description: "Mantenimiento programado del sistema de propulsión (WingFreight W1).",
    kind: "warning",
  },
  {
    id: "act-005",
    time: "2026-12-20T11:20:00",
    title: "Recepción confirmada",
    description: "SOL-2026-085 recibida en el Hospital de Nazareth (misión MIS-2026-108).",
    kind: "success",
  },
  {
    id: "act-006",
    time: "2026-12-19T08:10:00",
    title: "Ruta de demostración calculada",
    description: "Ruta geométrica El Tunal → Nazareth: 44.4 km estimados.",
    kind: "info",
  },
  {
    id: "act-007",
    time: "2026-12-18T15:00:00",
    title: "Aeronave AE-05 registrada",
    description: "Alta del multirotor QuadLogix Q6-40 en la flota simulada.",
    kind: "success",
  },
];

/** DEMO DATA — users for the settings screen. */
export const USERS: SystemUser[] = [
  {
    id: "usr-001",
    name: "Ana María Torres",
    email: "ana.torres@saludbogota.demo",
    role: "admin",
    active: true,
  },
  {
    id: "usr-002",
    name: "Camilo Reyes",
    email: "camilo.reyes@saludbogota.demo",
    role: "planner",
    active: true,
  },
  {
    id: "usr-003",
    name: "Sandra Villalba",
    email: "sandra.villalba@saludbogota.demo",
    role: "warehouse",
    active: true,
  },
  {
    id: "usr-004",
    name: "Julián Mora",
    email: "julian.mora@saludbogota.demo",
    role: "auditor",
    active: true,
  },
  {
    id: "usr-005",
    name: "Dra. Laura Gómez",
    email: "laura.gomez@nazareth.demo",
    role: "requester",
    active: true,
  },
];

export const USER_ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  planner: "Planificador logístico",
  warehouse: "Almacenista",
  auditor: "Auditor",
  requester: "Solicitante (Hospital Nazareth)",
};

/** DEMO DATA — topbar notifications. */
export const NOTIFICATIONS: Notification[] = [
  {
    id: "not-001",
    title: "Stock agotado",
    description: "Omeprazol 20 mg (MED-008) sin existencias.",
    time: "2026-12-23T09:00:00",
    kind: "danger",
  },
  {
    id: "not-002",
    title: "Misión en curso",
    description: "MIS-2026-109 en transporte simulado hacia Nazareth.",
    time: "2026-12-25T10:31:00",
    kind: "warning",
  },
  {
    id: "not-003",
    title: "Solicitud urgente aprobada",
    description: "SOL-2026-088 lista para planificación de misión.",
    time: "2026-12-24T09:00:00",
    kind: "success",
  },
];