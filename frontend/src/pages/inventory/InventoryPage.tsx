import { useMemo, useState } from "react";
import { Package, PackagePlus, Search, Eye } from "lucide-react";
import type { Medicine } from "../../types";
import { useMockData } from "../../contexts/MockDataContext";
import { MEDICINE_CATEGORIES } from "../../mocks/medicines";
import { stockStatusOf, STOCK_STATUS } from "../../utils/statusMaps";
import { formatNumber } from "../../utils/format";
import { PageHeader } from "../../components/common/PageHeader";
import { DemoBanner } from "../../components/common/PageHeader";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import { StatusBadge } from "../../components/ui/Badge";
import { EmptyRow, Table, TableWrapper, TBody, TD, THead, TR } from "../../components/ui/Table";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { MedicineForm } from "../../components/inventory/MedicineForm";
import { MedicineDetail } from "../../components/inventory/MedicineDetail";

type StatusFilter = "all" | "ok" | "low" | "out";

export default function InventoryPage() {
  const { medicines } = useMockData();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Medicine | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      const matchesSearch =
        q === "" || m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q);
      const matchesCategory = category === "all" || m.category === category;
      const matchesStatus =
        statusFilter === "all" || stockStatusOf(m.stock, m.minStock) === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [medicines, search, category, statusFilter]);

  const lowCount = medicines.filter((m) => stockStatusOf(m.stock, m.minStock) === "low").length;
  const outCount = medicines.filter((m) => stockStatusOf(m.stock, m.minStock) === "out").length;

  return (
    <div>
      <PageHeader
        title="Inventario de medicamentos"
        description="Catálogo y niveles de stock del punto de origen (datos de demostración)."
        actions={
          <Button variant="primary" onClick={() => setFormOpen(true)}>
            <PackagePlus size={16} />
            Registrar medicamento
          </Button>
        }
      />

      <DemoBanner>
        Inventario demostrativo con medicamentos ficticios. Los cambios que realices
        (registros y ajustes) viven únicamente en la memoria del navegador.
      </DemoBanner>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[4px] border border-line bg-surface px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-ink-soft">Referencias</p>
          <p className="text-lg font-bold text-ink">{medicines.length}</p>
        </div>
        <div className="rounded-[4px] border border-amber-200 bg-amber-50/60 px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-amber-700">Stock bajo</p>
          <p className="text-lg font-bold text-amber-700">{lowCount}</p>
        </div>
        <div className="rounded-[4px] border border-red-200 bg-red-50/60 px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-red-700">Agotados</p>
          <p className="text-lg font-bold text-red-700">{outCount}</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o código…"
            className="pl-9"
          />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto min-w-[160px]">
          <option value="all">Todas las categorías</option>
          {MEDICINE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="w-auto min-w-[150px]"
        >
          <option value="all">Todos los estados</option>
          <option value="ok">Suficiente</option>
          <option value="low">Stock bajo</option>
          <option value="out">Agotado</option>
        </Select>
      </div>

      <TableWrapper>
        <Table>
          <THead
            columns={[
              "Código",
              "Nombre",
              "Presentación",
              "Cantidad disponible",
              "Stock mínimo",
              "Estado",
              "Acciones",
            ]}
          />
          <TBody>
            {filtered.length === 0 ? (
              <EmptyRow colSpan={7} message="Sin resultados para los filtros aplicados." />
            ) : (
              filtered.map((m) => {
                const status = stockStatusOf(m.stock, m.minStock);
                return (
                  <TR key={m.id}>
                    <TD className="font-mono text-xs text-ink-soft">{m.code}</TD>
                    <TD>
                      <p className="font-medium text-ink">{m.name}</p>
                      <p className="text-[11px] text-ink-soft">{m.category}</p>
                    </TD>
                    <TD className="text-ink-soft">{m.presentation}</TD>
                    <TD>
                      <div className="w-32">
                        <p className="mb-1 text-xs font-semibold text-ink">
                          {formatNumber(m.stock)} {m.unit}
                        </p>
                        <ProgressBar
                          value={Math.min(100, (m.stock / Math.max(1, m.minStock * 2)) * 100)}
                          size="sm"
                          tone={status === "out" ? "danger" : status === "low" ? "warning" : "success"}
                        />
                      </div>
                    </TD>
                    <TD className="text-ink-soft">{formatNumber(m.minStock)}</TD>
                    <TD>
                      <StatusBadge config={STOCK_STATUS[status]} />
                    </TD>
                    <TD>
                      <Button variant="ghost" size="sm" onClick={() => setSelected(m)}>
                        <Eye size={14} />
                        Detalles
                      </Button>
                    </TD>
                  </TR>
                );
              })
            )}
          </TBody>
        </Table>
      </TableWrapper>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-soft">
        <Package size={13} />
        {filtered.length} de {medicines.length} medicamentos (demostración)
      </p>

      <MedicineForm open={formOpen} onClose={() => setFormOpen(false)} />
      <MedicineDetail medicine={selected} onClose={() => setSelected(null)} />
    </div>
  );
}