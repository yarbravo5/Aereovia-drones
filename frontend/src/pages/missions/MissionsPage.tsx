import { useMemo, useState } from "react";
import { Eye, Radar, Search } from "lucide-react";
import type { Mission, MissionStatus } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { MISSION_STATUS } from "../../utils/statusMaps";
import { formatDate } from "../../utils/format";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import { EmptyRow, Table, TableWrapper, TBody, TD, THead, TR } from "../../components/ui/Table";
import { StatusBadge } from "../../components/ui/Badge";
import { StatCard } from "../../components/ui/StatCard";
import { MissionDetail } from "../../components/missions/MissionDetail";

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

  const completed = missions.filter((m) => m.status === "completed").length;
  const inProgress = missions.filter((m) => m.status === "in_progress").length;
  const planned = missions.filter((m) => m.status === "planned").length;

  return (
    <div>
      <PageHeader
        title="Misiones de abastecimiento"
        description="Misiones simuladas registradas sobre la ruta El Tunal → Nazareth (demo)."
      />

      <DemoBanner>
        Misiones ficticias con estados demostrativos. Las creadas desde la planificación
        de rutas viven solo en la memoria del navegador durante la sesión.
      </DemoBanner>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Radar} label="Total misiones" value={missions.length} tone="primary" />
        <StatCard icon={Radar} label="Completadas" value={completed} tone="success" />
        <StatCard icon={Radar} label="En curso" value={inProgress} tone="accent" />
        <StatCard icon={Radar} label="Planificadas" value={planned} tone="warning" />
      </div>

      <div className="mb-4 mt-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código, solicitud o aeronave…"
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as MissionStatus | "all")}
          className="w-auto min-w-[170px]"
        >
          <option value="all">Todos los estados</option>
          {(Object.keys(MISSION_STATUS) as MissionStatus[]).map((s) => (
            <option key={s} value={s}>
              {MISSION_STATUS[s].label}
            </option>
          ))}
        </Select>
      </div>

      <TableWrapper>
        <Table>
          <THead
            columns={[
              "Código",
              "Solicitud",
              "Aeronave",
              "Ruta",
              "Fecha",
              "Estado",
              "Acciones",
            ]}
          />
          <TBody>
            {filtered.length === 0 ? (
              <EmptyRow colSpan={7} message="Sin misiones para los filtros aplicados." />
            ) : (
              filtered.map((m) => (
                <TR key={m.id}>
                  <TD className="font-mono text-xs font-semibold text-accent">{m.code}</TD>
                  <TD className="font-mono text-xs text-ink-soft">{m.requestCode}</TD>
                  <TD className="text-xs font-medium text-ink">{m.aircraftModel}</TD>
                  <TD className="text-xs text-ink-soft">{m.routeLabel}</TD>
                  <TD className="text-ink-soft">{formatDate(m.createdAt)}</TD>
                  <TD>
                    <StatusBadge config={MISSION_STATUS[m.status]} />
                  </TD>
                  <TD>
                    <Button variant="ghost" size="sm" onClick={() => setSelected(m)}>
                      <Eye size={14} />
                      Consultar
                    </Button>
                  </TD>
                </TR>
              ))
            )}
          </TBody>
        </Table>
      </TableWrapper>

      <p className="mt-3 text-xs text-ink-soft">
        {filtered.length} de {missions.length} misiones (demostración)
      </p>

      <MissionDetail mission={selected} onClose={() => setSelected(null)} />
    </div>
  );
}