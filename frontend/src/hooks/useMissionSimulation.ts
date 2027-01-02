import { useEffect, useRef, useSyncExternalStore } from "react";
import { MissionSimEngine } from "../simulation/MissionSimEngine";
import type { MissionSimParams, MissionSimSnapshot } from "../simulation/MissionSimEngine";

/**
 * React binding for the simulation engine.
 *
 * The engine instance lives for the lifetime of the mounting component (the
 * simulation page remounts it per mission via key=). useSyncExternalStore
 * keeps re-renders bounded by the engine's notify throttle (~10 Hz) instead
 * of re-rendering on every animation frame.
 */
export function useMissionSimulation(params: MissionSimParams): {
  engine: MissionSimEngine;
  snapshot: MissionSimSnapshot;
} {
  const engineRef = useRef<MissionSimEngine | null>(null);
  if (engineRef.current === null) {
    engineRef.current = new MissionSimEngine(params);
  }
  const engine = engineRef.current;

  useEffect(() => {
    return () => {
      engine.destroy();
    };
  }, [engine]);

  const snapshot = useSyncExternalStore(
    (listener) => engine.subscribe(listener),
    () => engine.getSnapshot(),
  );

  return { engine, snapshot };
}