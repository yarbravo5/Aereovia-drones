import { Pause, Play, RotateCcw, Square } from "lucide-react";
import type { SimulationStatus } from "../../hooks/useSimulation";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";

interface SimulationControlsProps {
  status: SimulationStatus;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onReset: () => void;
}

/** Simulation playback controls (demo interactions). */
export function SimulationControls({
  status,
  onStart,
  onPause,
  onResume,
  onFinish,
  onReset,
}: SimulationControlsProps) {
  return (
    <Card>
      <CardHeader title="Controles de la simulación" description="Escala temporal demo: 1 s real = 60 s simulados" />
      <CardContent>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Button variant="primary" disabled={status !== "idle"} onClick={onStart}>
            <Play size={15} />
            Iniciar
          </Button>
          <Button variant="secondary" disabled={status !== "running"} onClick={onPause}>
            <Pause size={15} />
            Pausar
          </Button>
          <Button variant="secondary" disabled={status !== "paused"} onClick={onResume}>
            <Play size={15} />
            Reanudar
          </Button>
          <Button
            variant="danger"
            disabled={status !== "running" && status !== "paused"}
            onClick={onFinish}
          >
            <Square size={15} />
            Finalizar
          </Button>
        </div>
        <Button variant="outline" className="mt-2 w-full" disabled={status === "idle"} onClick={onReset}>
          <RotateCcw size={15} />
          Reiniciar demo
        </Button>
      </CardContent>
    </Card>
  );
}