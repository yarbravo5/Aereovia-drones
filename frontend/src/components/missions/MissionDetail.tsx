import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  CalendarCheck,
  CircleCheck,
  Clock,
  Package,
  Plane,
  Radar,
  Route as RouteIcon,
  XCircle,
} from "lucide-react";
import type { Mission } from "../../types";
import { MISSION_STATUS } from "../../utils/statusMaps";
import { formatDate, formatDateTime, formatDuration, formatWeight } from "../../utils/format";
import { formatKm } from "../../utils/geo";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { StatusBadge } from "../ui/Badge";
import { RouteStrip } from "../common/RouteStrip";

const TIMELINE: Mission["status"][] = ["planned", "in_progress", "completed"];

const STRIP_TONE: Record<Mission["status"], "warning" | "accent" | "success" | "danger"> = {
  planned: "warning",
  in_progress: "accent",
  completed: "success",
  cancelled: "danger",
};

const STEP_ICON: Record<Mission["status"], LucideIcon> = {
  planned: CalendarCheck,
  in_progress: Radar,
  completed: CircleCheck,
  cancelled: XCircle,
};

const STEP_HINT: Record<Mission["status"], string> = {
  planned: "Lista para despacho",
  in_progress: "En tr\u00e1nsito simulado",
  completed: "Entrega registrada",
  cancelled: "No despachada",
};

/** Detail modal for a mission with route strip, flight data and demo timeline. */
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

  const tiles = [
    { icon: Plane, label: "Aeronave", value: mission.aircraftModel },
    { icon: RouteIcon, label: "Distancia", value: formatKm(mission.distanceKm) },
    {
      icon: Clock,
      label: "Duraci\u00f3n",
      value: cancelled ? "\u2014" : formatDuration(mission.durationMin),
    },
    { icon: Package, label: "Carga", value: formatWeight(mission.payloadKg) },
  ];

  return (
    <Modal
      open={!!mission}
      onClose={onClose}
      title={`Misi\u00f3n ${mission.code}`}
      description={`${mission.routeLabel} \u00b7 registrada el ${formatDateTime(mission.createdAt)}`}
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
              {"Ir a simulaci\u00f3n"}
            </Button>
          ) : null}
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge config={MISSION_STATUS[mission.status]} />
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft">
          Solicitud {mission.requestCode}
        </span>
      </div>

      <div className="mt-4 rounded-[3px] border border-line/70 bg-canvas/60 px-4 py-3.5">
        <RouteStrip
          label={mission.routeLabel}
          tone={STRIP_TONE[mission.status]}
          inFlight={mission.status === "in_progress"}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-[3px] border border-line/70 bg-canvas/60 p-3">
            <p className="flex items-center gap-1 font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-ink-soft">
              <tile.icon size={11} strokeWidth={2} aria-hidden />
              {tile.label}
            </p>
            <p className="mt-1 truncate font-mono text-[13px] font-bold text-ink" title={tile.value}>
              {tile.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-[3px] border border-line p-4">
        <p className="mb-4 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
          {"L\u00ednea de tiempo (demo)"}
        </p>
        {cancelled ? (
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-danger/40 bg-danger/[0.06] text-danger">
              <XCircle size={15} />
            </span>
            <div>
              <p className="text-xs font-semibold text-danger">{"Misi\u00f3n cancelada"}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">
                Cancelada antes de iniciar el transporte simulado.
              </p>
            </div>
          </div>
        ) : (
          <ol className="flex items-start">
            {TIMELINE.map((s, i) => {
              const done = i <= timelineIndex;
              const current = i === timelineIndex;
              const Icon = STEP_ICON[s];
              return (
                <li key={s} className="flex flex-1 items-start last:flex-none">
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 ${
                        done
                          ? "border-accent bg-accent text-accent-contrast"
                          : "border-line bg-surface text-slate-400"
                      }`}
                    >
                      {current && mission.status === "in_progress" ? (
                        <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2" aria-hidden>
                          <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-accent/60" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                        </span>
                      ) : null}
                      <Icon size={14} strokeWidth={2} />
                    </span>
                    <span
                      className={`text-[10px] ${done ? "font-semibold text-ink" : "text-ink-soft"}`}
                    >
                      {MISSION_STATUS[s].label}
                    </span>
                    <span className="hidden text-[9px] text-slate-400 sm:block">{STEP_HINT[s]}</span>
                  </div>
                  {i < TIMELINE.length - 1 ? (
                    <div
                      className={`mx-2 mt-[15px] h-0.5 flex-1 rounded ${
                        i < timelineIndex ? "bg-accent" : "bg-line"
                      }`}
                      aria-hidden
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-4 text-[11px] text-slate-400">
          {`Fecha de registro: ${formatDate(mission.createdAt)} \u00b7 Flujo demostrativo sin persistencia.`}
        </p>
      </div>
    </Modal>
  );
}