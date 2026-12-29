import { useEffect, useMemo, useRef, useState } from "react";
import type { LatLng } from "../types";
import { interpolate } from "../utils/geo";

export type SimulationStatus = "idle" | "running" | "paused" | "finished";

/**
 * Time scale of the demo: 1 real second = 60 simulated seconds.
 * A ~28 min mission then runs in ~28 real seconds.
 */
const DEFAULT_TIME_SCALE = 60;

const TICK_MS = 100;

interface UseSimulationParams {
  origin: LatLng;
  destination: LatLng;
  /** Mission distance in km. */
  distanceKm: number;
  /** Aircraft cruise speed in km/h. */
  cruiseSpeedKmh: number;
  /** Aircraft autonomy in minutes. */
  autonomyMin: number;
  timeScale?: number;
}

interface UseSimulationResult {
  status: SimulationStatus;
  /** Progress between 0 and 1. */
  progress: number;
  position: LatLng;
  /** Elapsed simulated time in seconds. */
  elapsedSimSec: number;
  /** Total simulated flight time in seconds. */
  totalSimSec: number;
  /** Remaining battery percentage (linear model). */
  batteryPct: number;
  /** Simulated link signal strength (degrades with distance from origin). */
  signalPct: number;
  distanceTraveledKm: number;
  distanceRemainingKm: number;
  start: () => void;
  pause: () => void;
  resume: () => void;
  finish: () => void;
  reset: () => void;
}

/**
 * Visual mission simulation with interpolated movement over a demo route.
 *
 * This is a DEMO simulation with fictional telemetry: it does not represent
 * real flight data nor a connection to physical drones.
 */
export function useSimulation({
  origin,
  destination,
  distanceKm,
  cruiseSpeedKmh,
  autonomyMin,
  timeScale = DEFAULT_TIME_SCALE,
}: UseSimulationParams): UseSimulationResult {
  const [status, setStatus] = useState<SimulationStatus>("idle");
  const [elapsedSimSec, setElapsedSimSec] = useState(0);

  const totalSimSec = useMemo(() => {
    if (cruiseSpeedKmh <= 0) return 0;
    return (distanceKm / cruiseSpeedKmh) * 3600;
  }, [distanceKm, cruiseSpeedKmh]);

  const totalSimSecRef = useRef(totalSimSec);
  totalSimSecRef.current = totalSimSec;
  const timeScaleRef = useRef(timeScale);
  timeScaleRef.current = timeScale;

  useEffect(() => {
    if (status !== "running") return;
    const id = window.setInterval(() => {
      setElapsedSimSec((prev) => {
        const simSecPerTick = (timeScaleRef.current * TICK_MS) / 1000;
        const next = prev + simSecPerTick;
        const total = totalSimSecRef.current;
        if (total > 0 && next >= total) {
          return total;
        }
        return next;
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [status]);

  // Completion is detected here (not inside the elapsed updater, which must
  // stay pure under React StrictMode double-invocation).
  useEffect(() => {
    if (status === "running" && totalSimSec > 0 && elapsedSimSec >= totalSimSec) {
      setStatus("finished");
    }
  }, [status, elapsedSimSec, totalSimSec]);

  const progress = totalSimSec > 0 ? Math.min(1, elapsedSimSec / totalSimSec) : 0;
  const position = interpolate(origin, destination, progress);

  const elapsedMin = elapsedSimSec / 60;
  const batteryPct =
    autonomyMin > 0 ? Math.max(0, 100 * (1 - elapsedMin / autonomyMin)) : 100;

  const distanceTraveledKm = distanceKm * progress;
  const signalPct = Math.max(0, 100 - progress * 22);
  const distanceRemainingKm = distanceKm - distanceTraveledKm;

  const start = () => {
    setStatus((prev) => (prev === "idle" ? "running" : prev));
  };
  const pause = () => {
    setStatus((prev) => (prev === "running" ? "paused" : prev));
  };
  const resume = () => {
    setStatus((prev) => (prev === "paused" ? "running" : prev));
  };
  const finish = () => {
    setStatus((prev) => (prev === "running" || prev === "paused" ? "finished" : prev));
  };
  const reset = () => {
    setStatus("idle");
    setElapsedSimSec(0);
  };

  return {
    status,
    progress,
    position,
    elapsedSimSec,
    totalSimSec,
    batteryPct,
    signalPct,
    distanceTraveledKm,
    distanceRemainingKm,
    start,
    pause,
    resume,
    finish,
    reset,
  };
}