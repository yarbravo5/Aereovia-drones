import { useMemo, useState } from "react";
import { ClipboardList, Eye, Search } from "lucide-react";
import type { RequestStatus, SupplyRequest } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { REQUEST_STATUS } from "../../utils/statusMaps";
import { formatDate } from "../../utils/format";
import { PageHeader, DemoBanner } from "../../components/common/PageHeader";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import { EmptyRow, Table, TableWrapper, TBody, TD, THead, TR } from "../../components/ui/Table";
import { StatusBadge } from "../../components/ui/Badge";
import { RequestForm } from "../../components/requests/RequestForm";
import { RequestDetail } from "../../components/requests/RequestDetail";

export default function RequestsPage() {
  const { requests } = useMockData();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "all">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<SupplyRequest | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesSearch =
        q === "" ||
        r.code.toLowerCase().includes(q) ||
        r.createdBy.toLowerCase().includes(q) ||
        r.items.some((it) => it.medicineName.toLowerCase().includes(q));
      const matchesStatus = statusFilter === "all" || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  return (
    <div>
      <PageHeader
        title="Solicitudes de abastecimiento"
        description="Necesidades registradas por el Hospital de Nazareth y el almacén de origen (demo)."
        actions={
          <Button variant="primary" onClick={() => setFormOpen(true)}>
            <ClipboardList size={16} />
            Nueva solicitud
          </Button>
        }
      />

      <DemoBanner>
        Solicitudes ficticias con flujo de estados demostrativo: Pendiente → Aprobada →
        En planificación → En transporte simulado → Recibida (o Cancelada). Sin persistencia real.
      </DemoBanner>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código, responsable o medicamento…"
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as RequestStatus | "all")}
          className="w-auto min-w-[190px]"
        >
          <option value="all">Todos los estados</option>
          {(Object.keys(REQUEST_STATUS) as RequestStatus[]).map((s) => (
            <option key={s} value={s}>
              {REQUEST_STATUS[s].label}
            </option>
          ))}
        </Select>
      </div>

      <TableWrapper>
        <Table>
          <THead
            columns={[
              "Código",
              "Fecha",
              "Medicamentos",
              "Cantidad total",
              "Estado",
              "Responsable",
              "Acciones",
            ]}
          />
          <TBody>
            {filtered.length === 0 ? (
              <EmptyRow colSpan={7} message="Sin solicitudes para los filtros aplicados." />
            ) : (
              filtered.map((r) => {
                const totalQty = r.items.reduce((acc, it) => acc + it.quantity, 0);
                return (
                  <TR key={r.id}>
                    <TD className="font-mono text-xs font-semibold text-accent">{r.code}</TD>
                    <TD className="text-ink-soft">{formatDate(r.createdAt)}</TD>
                    <TD className="text-ink-soft">{r.items.length}</TD>
                    <TD className="font-medium text-ink">{totalQty}</TD>
                    <TD>
                      <StatusBadge config={REQUEST_STATUS[r.status]} />
                    </TD>
                    <TD className="text-xs text-ink-soft">{r.createdBy}</TD>
                    <TD>
                      <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>
                        <Eye size={14} />
                        Consultar
                      </Button>
                    </TD>
                  </TR>
                );
              })
            )}
          </TBody>
        </Table>
      </TableWrapper>

      <p className="mt-3 text-xs text-ink-soft">
        {filtered.length} de {requests.length} solicitudes (demostración)
      </p>

      <RequestForm open={formOpen} onClose={() => setFormOpen(false)} />
      <RequestDetail request={selected} onClose={() => setSelected(null)} />
    </div>
  );
}