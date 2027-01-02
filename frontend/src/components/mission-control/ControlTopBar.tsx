import { useEffect, useState } from "react";
import { Activity, Radio } from "lucide-react";

interface ControlTopBarProps {
  missionCode: string | null;
  simLabel: string;
  simCls: string;
  /** null = probing; true = HTTP response received; false = network error. */
  backendOnline: boolean | null;
}

/** A. Top bar: mission control identity, sim state, system state, clock, link. */
export function ControlTopBar({ missionCode, simLabel, simCls, backendOnline }: ControlTopBarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const linkText =
    backendOnline === null ? "VERIFICANDO" : backendOnline ? "API EN L\u00cdNEA" : "API SIN CONEXI\u00d3N";
  const linkCls =
    backendOnline === null
      ? "mcc-link mcc-link--checking"
      : backendOnline
        ? "mcc-link mcc-link--online"
        : "mcc-link mcc-link--offline";

  return (
    <header className="mcc-topbar">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-accent/30 bg-accent/10 text-accent">
          <Activity size={16} strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold uppercase tracking-[0.14em] text-ink">
            Centro de Control de Misiones
          </p>
          <p className="truncate font-mono text-[9px] uppercase tracking-[0.18em] text-ink-soft">
            {'UAS \u00b7 Abastecimiento simulado \u00b7 Demo'}
          </p>
        </div>
        {missionCode ? (
          <span className="ml-2 hidden shrink-0 rounded-[3px] border border-line/50 bg-canvas px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-accent sm:inline-block">
            {missionCode}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2.5">
        <span className={simCls}>{simLabel}</span>
        <span className="hidden items-center gap-1.5 rounded-[3px] border border-warning/30 bg-warning/10 px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-warning md:flex">
          <Radio size={11} aria-hidden />
          {'Simulaci\u00f3n demo'}
        </span>
        <span className={linkCls}>{linkText}</span>
        <span className="hidden flex-col items-end leading-tight lg:flex">
          <span className="font-mono text-[12px] font-semibold tabular-nums text-ink">
            {now.toLocaleTimeString("es-CO", { hour12: false })}
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft">
            {now.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" })}
          </span>
        </span>
      </div>
    </header>
  );
}