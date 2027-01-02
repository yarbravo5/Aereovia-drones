import { CalendarClock, ChevronRight, Clock, Package, Plane, Route as RouteIcon } from "lucide-react";
import type { Mission, MissionStatus } from "../../types";
import { MISSION_STATUS } from "../../utils/statusMaps";
import { formatDate, formatDuration, formatWeight } from "../../utils/format";
import { formatKm } from "../../utils/geo";
import { StatusBadge } from "../ui/Badge";
import { RouteStrip } from "../common/RouteStrip";

/** Top status edge bar per mission status (same palette as the badge tones). */
const STATUS_EDGE: Record<MissionStatus, string> = {
  planned: "bg-warning",
  in_progress: "bg-accent",
  completed: "bg-success",
  cancelled: "bg-danger",
};

const STRIP_TONE: Record<MissionStatus, "warning" | "accent" | "success" | "danger"> = {
  planned: "warning",
  in_progress: "accent",
  completed: "success",
  cancelled: "danger",
};

interface MissionCardProps {
  mission: Mission;
  index: number;
  onOpen: (mission: Mission) => void;
}

/** Dispatch card: status edge, route strip, flight metadata and open action. */
export function MissionCard({ mission, index, onOpen }: MissionCardProps) {
  const tiles = [
    { icon: Plane, label: "Aeronave", value: mission.aircraftModel },
    { icon: RouteIcon, label: "Distancia", value: formatKm(mission.distanceKm) },
    {
      icon: Clock,
      label: "Duraci\u00f3n",
      value: mission.status === "cancelled" ? "\u2014" : formatDuration(mission.durationMin),
    },
    { icon: Package, label: "Carga", value: formatWeight(mission.payloadKg) },
  ];

  return (
    <button
      type="button"
      onClick={() => onOpen(mission)}
      className="av-card-enter group relative overflow-hidden rounded-lg border border-line bg-surface text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-ink-soft/50 hover:shadow-md"
      style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
    >
      <span aria-hidden className={`block h-[3px] w-full ${STATUS_EDGE[mission.status]}`} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-mono text-[12.5px] font-bold leading-tight text-ink">
              {mission.code}
            </h3>
            <p className="mt-0.5 font-mono text-[10px] text-ink-soft">
              Solicitud {mission.requestCode}
            </p>
          </div>
          <span className="shrink-0">
            <StatusBadge config={MISSION_STATUS[mission.status]} />
          </span>
        </div>

        <div className="mt-4 rounded-[3px] border border-line/60 bg-canvas/60 px-3 py-2.5">
          <RouteStrip
            label={mission.routeLabel}
            tone={STRIP_TONE[mission.status]}
            inFlight={mission.status === "in_progress"}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-[3px] border border-line/60 bg-canvas/60 px-2.5 py-2"
            >
              <p className="flex items-center gap-1 font-mono text-[9px] font-medium uppercase tracking-[0.08em] text-ink-soft">
                <tile.icon size={10} strokeWidth={2} aria-hidden />
                {tile.label}
              </p>
              <p
                className="mt-1 truncate font-mono text-[11px] font-semibold text-ink"
                title={tile.value}
              >
                {tile.value}
              </p>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-line/60 px-4 py-2">
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft">
          <CalendarClock size={11} aria-hidden />
          {formatDate(mission.createdAt)}
        </span>
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em]">
          <span className="text-ink-soft opacity-0 transition-opacity group-hover:opacity-100">
            Ver detalle
          </span>
          <ChevronRight
            size={14}
            className="shrink-0 text-slate-300 transition-colors group-hover:text-accent"
          />
        </span>
      </div>
    </button>
  );
}