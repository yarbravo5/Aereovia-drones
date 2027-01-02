import type { SimulationState } from "../../simulation/MissionSimEngine";

/** Spanish labels + CSS classes for the seven simulation states. */
export const SIM_STATE_CONFIG: Record<SimulationState, { label: string; cls: string }> = {
  pending: { label: "PENDIENTE", cls: "mcc-state mcc-state--pending" },
  preparing: { label: "PREPARANDO", cls: "mcc-state mcc-state--preparing" },
  running: { label: "EN EJECUCI\u00d3N", cls: "mcc-state mcc-state--running" },
  paused: { label: "PAUSADA", cls: "mcc-state mcc-state--paused" },
  completed: { label: "COMPLETADA", cls: "mcc-state mcc-state--completed" },
  cancelled: { label: "CANCELADA", cls: "mcc-state mcc-state--cancelled" },
  error: { label: "ERROR", cls: "mcc-state mcc-state--error" },
};