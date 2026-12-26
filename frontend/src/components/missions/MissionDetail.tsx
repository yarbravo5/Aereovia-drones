import { useNavigate } from "react-router-dom";
import { Radar } from "lucide-react";
import type { Mission } from "../../types";
import { MISSION_STATUS } from "../../utils/statusMaps";
import { formatDate, formatDateTime, formatDuration, formatWeight } from "../../utils/format";
import { formatKm } from "../../utils/geo";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { StatusBadge } from "../ui/Badge";

const TIMELINE: Mission["status"][] = ["planned", "in_progress", "completed"];

/** Detail modal for a mission with a demo status timeline. */
export function MissionDetail({
  mission,
  onClose,
}: {
  mission: Mission | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  if (!mission) return null;

  const timelineIndex = TIMELINE.indexOf(mission.status);
  const cancelled = mission.status === "cancelled";

  return (
    <Modal
      open={!!mission}
      onClose={onClose}
      title={`Misión ${mission.code}`}
      description={`${mission.routeLabel} · registrada el ${formatDateTime(mission.createdAt)}`}
      size="lg"
      footer={
        <>
          {mission.status === "planned" || mission.status === "in_progress" ? (
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                navigate("/simulation", { state: { missionId: mission.id } });
              }}
            >
              <Radar size={15} />
              Ir a simulación
            </Button>
          ) : null}
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-2">
        <StatusBadge config={MISSION_STATUS[mission.status]} />
        <span className="text-xs text-ink-soft">Solicitud {mission.requestCode}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Aeronave</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{mission.aircraftModel}</p>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Distancia</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{formatKm(mission.distanceKm)}</p>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Duración</p>
          <p className="mt-0.5 text-sm font-bold text-ink">
            {mission.status === "cancelled" ? "—" : formatDuration(mission.durationMin)}
          </p>
        </div>
        <div className="rounded-[3px] bg-canvas p-3">
          <p className="text-[10px] uppercase tracking-wide text-ink-soft">Carga</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{formatWeight(mission.payloadKg)}</p>
        </div>
      </div>

      <div className="mt-5 rounded-[3px] border border-line p-4">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
          Línea de tiempo (demo)
        </p>
        {cancelled ? (
          <p className="text-xs text-danger">
            Misión cancelada antes de iniciar el transporte simulado.
          </p>
        ) : (
          <ol className="flex items-center">
            {TIMELINE.map((s, i) => {
              const done = i <= timelineIndex;
              return (
                <li key={s} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                        done
                          ? "border-accent bg-accent text-white"
                          : "border-line bg-surface text-slate-400"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className={`text-[10px] ${done ? "font-semibold text-ink" : "text-ink-soft"}`}>
                      {MISSION_STATUS[s].label}
                    </span>
                  </div>
                  {i < TIMELINE.length - 1 ? (
                    <div className={`mx-2 h-0.5 flex-1 rounded ${done ? "bg-accent" : "bg-line"}`} />
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-3 text-[11px] text-slate-400">
          Fecha de registro: {formatDate(mission.createdAt)} · Flujo demostrativo sin persistencia.
        </p>
      </div>
    </Modal>
  );
}