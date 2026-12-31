import { stockStatusOf } from "../../utils/statusMaps";
import { ProgressBar } from "../ui/ProgressBar";
import { Badge } from "../ui/Badge";

/** Structural subset the widget renders (mock Medicine or MedicineView). */
interface StockSummary {
  id: number | string;
  code: string;
  name: string;
  stock: number;
  minStock: number;
}

/** List of medicines at or below their minimum stock (dashboard widget). */
export function LowStockList({ medicines }: { medicines: StockSummary[] }) {
  const sorted = [...medicines]
    .filter((m) => m.stock <= m.minStock)
    .sort((a, b) => a.stock / Math.max(1, a.minStock) - b.stock / Math.max(1, b.minStock))
    .slice(0, 6);

  if (sorted.length === 0) {
    return <p className="px-5 pb-5 text-sm text-ink-soft">Sin medicamentos en alerta.</p>;
  }

  return (
    <ul className="space-y-3">
      {sorted.map((m) => {
        const status = stockStatusOf(m.stock, m.minStock);
        const ratio = Math.min(100, (m.stock / Math.max(1, m.minStock)) * 100);
        return (
          <li key={m.id} className="rounded-[3px] border border-line/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink">{m.name}</p>
                <p className="text-[10px] text-ink-soft">
                  {m.code} · stock {m.stock} / mín {m.minStock}
                </p>
              </div>
              <Badge tone={status === "out" ? "danger" : "warning"} dot>
                {status === "out" ? "Agotado" : "Bajo"}
              </Badge>
            </div>
            <div className="mt-2">
              <ProgressBar
                value={ratio}
                size="sm"
                tone={status === "out" ? "danger" : "warning"}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}