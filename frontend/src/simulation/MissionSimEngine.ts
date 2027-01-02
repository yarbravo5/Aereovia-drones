import { haversineKm, interpolate } from "../utils/geo";

/**
 * Framework-agnostic mission simulation engine.
 *
 * RESPONSIBILITIES (and nothing else):
 * - Own the simulation state machine: pendiente -> preparando -> en ejecucion
 *   -> pausada/completada/cancelada, plus error.
 * - Advance a virtual UAS along a waypoint route at the aircraft cruise speed.
 * - Compute telemetry from aircraft/route parameters (NO random values):
 *   battery follows the linear model over the aircraft autonomy (same formula
 *   as utils/simulation.estimateBatteryPct), signal degrades with progress
 *   (existing demo model), distances use haversine.
 * - Emit a chronological event log and notify subscribers on changes.
 *
 * The engine knows NOTHING about React, Cesium or the DOM. Visual layers
 * subscribe to getSnapshot() and drive their render from it.
 */

export type SimulationState =
  | "pending"
  | "preparing"
  | "running"
  | "paused"
  | "completed"
  | "cancelled"
  | "error";

/** Route vertex. The current demo route has two waypoints (origin/destination). */
export interface Waypoint {
  lat: number;
  lng: number;
  name: string;
}

export interface SimEvent {
  id: number;
  /** Simulated clock (seconds since mission start) when the event happened. */
  simClockSec: number;
  kind: "info" | "success" | "warning" | "danger";
  message: string;
}

/** Telemetry sample recorded while the simulation runs (for live charts). */
export interface SimSample {
  t: number;
  batteryPct: number;
  altitudeM: number;
  signalPct: number;
  speedKmh: number;
}

export interface MissionSimSnapshot {
  state: SimulationState;
  progress: number;
  position: { lat: number; lng: number };
  headingDeg: number;
  altitudeM: number;
  speedKmh: number;
  batteryPct: number;
  signalPct: number;
  distanceTraveledKm: number;
  distanceRemainingKm: number;
  totalDistanceKm: number;
  elapsedSimSec: number;
  totalSimSec: number;
  remainingSimSec: number;
  payloadKg: number;
  speedScale: number;
  error: string | null;
  events: SimEvent[];
  history: SimSample[];
}

export interface MissionSimParams {
  route: Waypoint[];
  cruiseSpeedKmh: number;
  autonomyMin: number;
  payloadKg: number;
  /**
   * Simulated height above ground (meters). ILLUSTRATIVE parameter pending
   * flight-profile configuration - it is NOT random, it is a fixed constant.
   */
  aglM?: number;
  /**
   * Ground elevation sampler (meters). Wired by the Cesium scene from the
   * loaded terrain; defaults to 0 (ellipsoid) when not provided.
   */
  groundElevationM?: (lat: number, lng: number) => number;
  /** Real-time multiplier: 60 means 1 real second = 60 simulated seconds. */
  speedScale?: number;
}

interface Segment {
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  bearingDeg: number;
  lengthKm: number;
  cumStartKm: number;
}

const NOTIFY_MS = 100;
const MAX_EVENTS = 80;

function bearingDeg(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const toRad = Math.PI / 180;
  const lat1 = from.lat * toRad;
  const lat2 = to.lat * toRad;
  const dLon = (to.lng - from.lng) * toRad;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

export class MissionSimEngine {
  private readonly segments: Segment[] = [];
  private readonly totalKm: number;
  private readonly totalSimSec: number;
  private readonly autonomyMin: number;
  private readonly cruiseSpeedKmh: number;
  private readonly payloadKg: number;
  private readonly aglM: number;
  private readonly groundElevationM: (lat: number, lng: number) => number;

  private state: SimulationState = "pending";
  private elapsedSimSec = 0;
  private speedScale: number;
  private error: string | null = null;
  private events: SimEvent[] = [];
  private history: SimSample[] = [];
  private nextEventId = 1;
  private batteryWarned = false;
  private milestonesFired = new Set<number>();

  private rafId: number | null = null;
  private lastFrameAt = 0;
  private lastNotifyAt = 0;
  private snapshot: MissionSimSnapshot;
  private listeners = new Set<() => void>();

  constructor(params: MissionSimParams) {
    if (params.route.length < 2) {
      throw new Error("La ruta de simulación requiere al menos dos puntos.");
    }
    this.cruiseSpeedKmh = params.cruiseSpeedKmh;
    this.autonomyMin = params.autonomyMin;
    this.payloadKg = params.payloadKg;
    this.aglM = params.aglM ?? 120;
    this.groundElevationM = params.groundElevationM ?? (() => 0);
    this.speedScale = params.speedScale ?? 60;

    let cum = 0;
    for (let i = 0; i < params.route.length - 1; i++) {
      const from = { lat: params.route[i].lat, lng: params.route[i].lng };
      const to = { lat: params.route[i + 1].lat, lng: params.route[i + 1].lng };
      const lengthKm = haversineKm(from, to);
      this.segments.push({ from, to, bearingDeg: bearingDeg(from, to), lengthKm, cumStartKm: cum });
      cum += lengthKm;
    }
    this.totalKm = cum;
    this.totalSimSec = this.cruiseSpeedKmh > 0 ? (this.totalKm / this.cruiseSpeedKmh) * 3600 : 0;
    this.snapshot = this.buildSnapshot();
  }

  // --- Public API -----------------------------------------------------------

  getSnapshot(): MissionSimSnapshot {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** pendiente -> preparando (the scene finished loading the scenario). */
  prepare(): void {
    if (this.state !== "pending") return;
    this.setState("preparing");
    this.logEvent("info", "Escenario geográfico cargado. Aeronave lista en el punto de origen.");
  }

  start(): void {
    if (this.state === "pending" || this.state === "preparing") {
      if (this.totalSimSec <= 0) {
        this.fail("La aeronave no tiene velocidad de crucero válida para simular.");
        return;
      }
      this.setState("running");
      this.logEvent("success", "Despegue simulado: la aeronave inicia el recorrido.");
      this.startLoop();
    }
  }

  pause(): void {
    if (this.state !== "running") return;
    this.setState("paused");
    this.logEvent("warning", "Simulación en pausa.");
    this.stopLoop();
  }

  resume(): void {
    if (this.state !== "paused") return;
    this.setState("running");
    this.logEvent("info", "Simulación reanudada.");
    this.startLoop();
  }

  /** Manual end: completada if the aircraft arrived, cancelada otherwise. */
  finish(): void {
    if (this.state !== "running" && this.state !== "paused") return;
    this.stopLoop();
    if (this.progressOf(this.elapsedSimSec) >= 1) {
      this.setState("completed");
      this.logEvent("success", "Misión completada: llegada registrada en el destino.");
    } else {
      this.setState("cancelled");
      this.logEvent("danger", "Simulación finalizada manualmente antes de la llegada.");
    }
  }

  reset(): void {
    this.stopLoop();
    this.state = "pending";
    this.elapsedSimSec = 0;
    this.error = null;
    this.batteryWarned = false;
    this.milestonesFired.clear();
    this.events = [];
    this.history = [];
    this.logEvent("info", "Simulación reiniciada. Seleccioná iniciar para volver a ejecutar.");
    this.commit(true);
  }

  setSpeedScale(scale: number): void {
    this.speedScale = Math.max(1, scale);
    this.commit(true);
  }

  destroy(): void {
    this.stopLoop();
    this.listeners.clear();
  }

  // --- Internals ------------------------------------------------------------

  private progressOf(elapsed: number): number {
    return this.totalSimSec > 0 ? Math.min(1, elapsed / this.totalSimSec) : 0;
  }

  private setState(next: SimulationState): void {
    this.state = next;
    this.commit(true);
  }

  private fail(message: string): void {
    this.stopLoop();
    this.error = message;
    this.state = "error";
    this.logEvent("danger", message);
    this.commit(true);
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastFrameAt = performance.now();
    const tick = (now: number): void => {
      try {
        const dtRealSec = Math.min(0.5, (now - this.lastFrameAt) / 1000);
        this.lastFrameAt = now;
        this.elapsedSimSec = Math.min(this.totalSimSec, this.elapsedSimSec + dtRealSec * this.speedScale);

        if (this.elapsedSimSec >= this.totalSimSec) {
          this.elapsedSimSec = this.totalSimSec;
          this.stopLoop();
          this.state = "completed";
          this.logEvent("success", "Llegada al destino: Hospital de Nazareth (simulado).");
          this.commit(true);
          return;
        }

        this.checkMilestones();
        this.commit(false);
      } catch (err) {
        this.fail(err instanceof Error ? err.message : "Error desconocido en el motor de simulación.");
        return;
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private checkMilestones(): void {
    const progress = this.progressOf(this.elapsedSimSec);
    for (const mark of [25, 50, 75]) {
      if (!this.milestonesFired.has(mark) && progress >= mark / 100) {
        this.milestonesFired.add(mark);
        this.logEvent("info", `Progreso de misión: ${mark}% del trayecto.`);
      }
    }
    const batteryPct = this.batteryOf(this.elapsedSimSec);
    if (!this.batteryWarned && batteryPct <= 20) {
      this.batteryWarned = true;
      this.logEvent("warning", `Batería simulada por debajo del 20% (${Math.round(batteryPct)}%).`);
    }
  }

  private batteryOf(elapsed: number): number {
    if (this.autonomyMin <= 0) return 100;
    const elapsedMin = elapsed / 60;
    return Math.max(0, Math.min(100, 100 * (1 - elapsedMin / this.autonomyMin)));
  }

  /** Position + active segment for a traveled distance. */
  private positionAt(traveledKm: number): {
    position: { lat: number; lng: number };
    headingDeg: number;
  } {
    const clamped = Math.max(0, Math.min(this.totalKm, traveledKm));
    let seg = this.segments[this.segments.length - 1];
    let t = 1;
    for (const s of this.segments) {
      if (clamped <= s.cumStartKm + s.lengthKm) {
        seg = s;
        t = s.lengthKm > 0 ? (clamped - s.cumStartKm) / s.lengthKm : 1;
        break;
      }
    }
    const pos = interpolate(seg.from, seg.to, t);
    return { position: { lat: pos.lat, lng: pos.lng }, headingDeg: seg.bearingDeg };
  }

  private logEvent(kind: SimEvent["kind"], message: string): void {
    this.events = [
      ...this.events.slice(-MAX_EVENTS + 1),
      { id: this.nextEventId++, simClockSec: this.elapsedSimSec, kind, message },
    ];
  }

  private buildSnapshot(): MissionSimSnapshot {
    const progress = this.progressOf(this.elapsedSimSec);
    const traveledKm = this.totalKm * progress;
    const { position, headingDeg } = this.positionAt(traveledKm);
    const groundM = this.groundElevationM(position.lat, position.lng) || 0;
    const batteryPct = this.batteryOf(this.elapsedSimSec);
    return {
      state: this.state,
      progress,
      position,
      headingDeg,
      altitudeM: groundM + this.aglM,
      speedKmh: this.state === "running" ? this.cruiseSpeedKmh : 0,
      batteryPct,
      signalPct: Math.max(0, 100 - progress * 22),
      distanceTraveledKm: traveledKm,
      distanceRemainingKm: this.totalKm - traveledKm,
      totalDistanceKm: this.totalKm,
      elapsedSimSec: this.elapsedSimSec,
      totalSimSec: this.totalSimSec,
      remainingSimSec: Math.max(0, this.totalSimSec - this.elapsedSimSec),
      payloadKg: this.payloadKg,
      speedScale: this.speedScale,
      error: this.error,
      events: this.events,
      history: this.history,
    };
  }

  /** Rebuild the snapshot and notify (throttled during ticking). */
  private commit(force: boolean): void {
    if (
      this.state === "running" &&
      this.history[this.history.length - 1]?.t !== this.elapsedSimSec
    ) {
      const progress = this.progressOf(this.elapsedSimSec);
      const { position } = this.positionAt(this.totalKm * progress);
      const groundM = this.groundElevationM(position.lat, position.lng) || 0;
      this.history = [
        ...this.history.slice(-399),
        {
          t: this.elapsedSimSec,
          batteryPct: this.batteryOf(this.elapsedSimSec),
          altitudeM: groundM + this.aglM,
          signalPct: Math.max(0, 100 - progress * 22),
          speedKmh: this.cruiseSpeedKmh,
        },
      ];
    }
    this.snapshot = this.buildSnapshot();
    const now = performance.now();
    if (!force && now - this.lastNotifyAt < NOTIFY_MS) return;
    this.lastNotifyAt = now;
    for (const listener of this.listeners) {
      listener();
    }
  }
}