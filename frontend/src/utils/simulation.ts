/**
 * Simulation estimation helpers (demo model).
 *
 * These formulas are intentionally simple and are documented as such.
 * They mirror the initial estimations described in
 * backend/app/domain/calculations (to be calibrated in later phases).
 */

/** Estimated flight time in minutes for a distance at cruise speed. */
export function estimateFlightMinutes(distanceKm: number, cruiseSpeedKmh: number): number {
  if (cruiseSpeedKmh <= 0) return 0;
  return (distanceKm / cruiseSpeedKmh) * 60;
}

/** Estimated battery consumption percentage (linear over full autonomy). */
export function estimateBatteryPct(flightMinutes: number, autonomyMin: number): number {
  if (autonomyMin <= 0) return 100;
  return Math.min(100, (flightMinutes / autonomyMin) * 100);
}

/** Estimated energy consumption in Wh for a mission. */
export function estimateEnergyWh(batteryWh: number, batteryPctUsed: number): number {
  return (batteryWh * batteryPctUsed) / 100;
}

/** Whether an aircraft can cover the mission without exceeding its autonomy. */
export function canCoverAutonomy(flightMinutes: number, autonomyMin: number): boolean {
  return flightMinutes <= autonomyMin;
}

/** Whether the payload fits within the aircraft capacity. */
export function canCarryPayload(payloadKg: number, capacityKg: number): boolean {
  return payloadKg <= capacityKg;
}