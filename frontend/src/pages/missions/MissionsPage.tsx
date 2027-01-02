import { useMemo, useState } from "react";
import { CalendarClock, CircleCheck, Radar, Search, Waypoints } from "lucide-react";
import type { Mission, MissionStatus } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { Input } from "../../components/ui/Input";
import { Card } from "../../components/ui/Card";
import { StatCard } from "../../components/ui/StatCard";
import { MissionCard } from "../../components/missions/MissionCard";
import { MissionDetail } from "../../components/missions/MissionDetail";

const FILTERS: (MissionStatus | "all")[] = [
  "all",
  "planned",
  "in_progress",
  "completed",
  "cancelled",
];

const FILTER_LABEL: Record<MissionStatus | "all", string> = {
  all: "Todas",
  planned: "Planificadas",
  in_progress: "En curso",
  completed: "Completadas",
  cancelled: "Canceladas",
};

export default function MissionsPage() {
  const { missions } = useMockData();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<MissionStatus | "all">("all");
  const [selected, setSelected] = useState<Mission | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return missions.filter((m) => {
      const matchesSearch =
        q === "" ||
        m.code.toLowerCase().includes(q) ||
        m.requestCode.toLowerCase().includes(q) ||
        m.aircraftModel.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || m.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [missions, search, statusFilter]);

  const counts = useMemo(() => {
    const base: Record<MissionStatus | "all", number> = {
      all: missions.length,
      planned: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const m of missions) base[m.status] += 1;
    return base;
  }, [missions]);

  return (
    <div>
      <PageHeader
        title="Misiones de abastecimiento"
        description={"Misiones simuladas registradas sobre la ruta El Tunal \u2192 Nazareth (demo)."}
      />

      <DemoBanner>
        {
          "Misiones ficticias con estados demostrativos. Las creadas desde la planificaci\u00f3n de rutas viven solo en la memoria del navegador durante la sesi\u00f3n."
        }
      </DemoBanner>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Waypoints} label="Total misiones" value={missions.length} tone="primary" />
        <StatCard icon={CircleCheck} label="Completadas" value={counts.completed} tone="success" />
        <StatCard icon={Radar} label="En curso" value={counts.in_progress} tone="accent" />
        <StatCard icon={CalendarClock} label="Planificadas" value={counts.planned} tone="warning" />
      </div>

      <div className="mb-4 mt-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={"Buscar por c\u00f3digo, solicitud o aeronave\u2026"}
            className="pl-9"
          />
        </div>
        <nav
          className="av-nav-scroll flex gap-1 overflow-x-auto rounded-[4px] border border-line bg-surface p-1.5"
          aria-label="Filtrar misiones por estado"
        >
          {FILTERS.map((f) => {
            const active = statusFilter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                aria-pressed={active}
                className={`flex shrink-0 items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                  active ? "bg-primary text-white" : "text-ink-soft hover:bg-canvas hover:text-ink"
                }`}
              >
                <span className="whitespace-nowrap">{FILTER_LABEL[f]}</span>
                <span
                  className={`font-mono text-[10px] ${active ? "text-white/70" : "text-slate-400"}`}
                >
                  {counts[f]}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-canvas text-ink-soft">
            <Radar size={20} strokeWidth={1.8} />
          </span>
          <p className="font-mono text-[11px] text-ink-soft">
            Sin misiones para los filtros aplicados.
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((m, i) => (
            <MissionCard key={m.id} mission={m} index={i} onOpen={setSelected} />
          ))}
        </div>
      )}

      <p className="mt-4 text-xs text-ink-soft">
        {`${filtered.length} de ${missions.length} misiones (demostraci\u00f3n) - pulsa una tarjeta para ver el detalle y la l\u00ednea de tiempo`}
      </p>

      <MissionDetail mission={selected} onClose={() => setSelected(null)} />
    </div>
  );
}