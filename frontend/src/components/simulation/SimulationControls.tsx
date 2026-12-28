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

/** Simulation playback controls — the primary action for each state stands out. */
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
      <CardHeader
        title="Controles"
        description="Escala temporal demo: 1 s real = 60 s simulados"
      />
      <CardContent className="space-y-2">
        {status === "idle" ? (
          <Button variant="primary" className="h-10 w-full" onClick={onStart}>
            <Play size={16} />
            Iniciar simulación
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {status === "running" ? (
              <Button variant="secondary" onClick={onPause}>
                <Pause size={15} />
                Pausar
              </Button>
            ) : (
              <Button variant="primary" disabled={status === "finished"} onClick={onResume}>
                <Play size={15} />
                Reanudar
              </Button>
            )}
            <Button
              variant="danger"
              disabled={status === "finished"}
              onClick={onFinish}
            >
              <Square size={15} />
              Finalizar
            </Button>
          </div>
        )}
        <Button
          variant="outline"
          className="w-full"
          disabled={status === "idle"}
          onClick={onReset}
        >
          <RotateCcw size={15} />
          Reiniciar demo
        </Button>
      </CardContent>
    </Card>
  );
}
