import { Pause, Play, RotateCcw, Square } from "lucide-react";
import type { MissionSimEngine, MissionSimSnapshot } from "../../simulation/MissionSimEngine";
import { formatClock } from "../../utils/format";

const SPEED_STEPS = [1, 5, 15, 30, 60, 120];

const EVENT_DOT: Record<string, string> = {
  info: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

interface PlaybackBarProps {
  engine: MissionSimEngine;
  snapshot: MissionSimSnapshot;
}

/** E. Bottom bar: playback controls, speed, progress and event log. */
export function PlaybackBar({ engine, snapshot }: PlaybackBarProps) {
  const state = snapshot.state;
  const progressPct = Math.round(snapshot.progress * 100);
  const eventsDesc = [...snapshot.events].reverse();

  return (
    <section className="mcc-panel">
      <div className="flex flex-wrap items-center gap-2 border-b border-line/50 pb-3">
        {state === "running" ? (
          <button type="button" className="mcc-btn mcc-btn--secondary" onClick={() => engine.pause()}>
            <Pause size={14} />
            Pausar
          </button>
        ) : (
          <button
            type="button"
            className="mcc-btn mcc-btn--primary"
            disabled={state !== "preparing" && state !== "pending" && state !== "paused"}
            onClick={() => engine.start()}
          >
            <Play size={14} />
            {state === "paused" ? "Reanudar" : "Iniciar"}
          </button>
        )}
        <button
          type="button"
          className="mcc-btn mcc-btn--secondary"
          disabled={state !== "running" && state !== "paused"}
          onClick={() => engine.finish()}
        >
          <Square size={13} />
          Finalizar
        </button>
        <button
          type="button"
          className="mcc-btn mcc-btn--ghost"
          disabled={state === "pending" && snapshot.elapsedSimSec === 0}
          onClick={() => engine.reset()}
        >
          <RotateCcw size={13} />
          Reiniciar
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden font-mono text-[8.5px] uppercase tracking-[0.14em] text-ink-soft sm:inline">
            Velocidad
          </span>
          <div className="flex overflow-hidden rounded-[3px] border border-line/50">
            {SPEED_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => engine.setSpeedScale(step)}
                aria-pressed={snapshot.speedScale === step}
                className={`px-2 py-1 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                  snapshot.speedScale === step
                    ? "bg-accent/15 text-accent"
                    : "text-ink-soft hover:bg-canvas hover:text-ink"
                }`}
              >
                {`${step}\u00d7`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="py-3">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft">
          <span>{`Progreso de misi\u00f3n \u00b7 ${progressPct} %`}</span>
          <span className="tabular-nums">
            {formatClock(snapshot.elapsedSimSec)} / {formatClock(snapshot.totalSimSec)} (sim.)
            {` \u00b7 escala ${snapshot.speedScale}\u00d7`}
          </span>
        </div>
        <div className="mcc-bar" role="progressbar" aria-label="Progreso de la misi\u00f3n">
          <div
            className="mcc-bar__fill mcc-bar__fill--progress"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="border-t border-line/50 pt-2.5">
        <p className="mb-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
          {"Registro cronol\u00f3gico de eventos"}
        </p>
        <ul className="mcc-log">
          {eventsDesc.length === 0 ? (
            <li className="px-1 py-1 text-[10.5px] text-ink-soft">
              {"Sin eventos todav\u00eda. Inici\u00e1 la simulaci\u00f3n para registrar el vuelo."}
            </li>
          ) : (
            eventsDesc.map((event) => (
              <li key={event.id} className="flex items-baseline gap-2 px-1 py-1 text-[10.5px]">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${EVENT_DOT[event.kind] ?? "bg-ink-soft"}`} aria-hidden />
                <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-ink-soft">
                  {formatClock(event.simClockSec)}
                </span>
                <span className="text-ink">{event.message}</span>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
}