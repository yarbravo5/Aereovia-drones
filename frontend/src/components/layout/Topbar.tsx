import { NavLink } from "react-router-dom";
import { NAV_ITEMS } from "../../routes/navigation";

/** Top navigation: mirror-glass brand bar + centered section buttons. */
export function Topbar() {
  return (
    <header className="shrink-0 border-b border-line bg-surface/70 backdrop-blur-sm">
      {/* Brand row — mirror glass panel (translucent gray + blur + top sheen) */}
      <div className="flex h-14 items-center gap-3 bg-slate-400/30 px-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] backdrop-blur-md lg:px-6">
        <img src="/logo.svg" alt="Aereovía" className="h-9 w-9" />
        <div className="min-w-0">
          <p className="text-sm font-bold tracking-tight text-primary">Aereovía</p>
          <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-ink-soft">
            Logística médica simulada
          </p>
        </div>
        <span className="ml-auto hidden items-center gap-2 rounded-[3px] border border-ink-soft/60 bg-surface/60 px-2.5 py-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-ink-soft md:inline-flex">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
          </span>
          Simulación activa
        </span>
      </div>

      {/* Section buttons — centered, horizontally scrollable on narrow screens */}
      <nav className="av-nav-scroll overflow-x-auto border-t border-white/40">
        <div className="mx-auto flex w-max items-stretch gap-0.5 px-2 lg:px-4">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-[12px] font-medium transition-colors ${
                  isActive
                    ? "border-accent text-accent"
                    : "border-transparent text-ink-soft hover:border-line hover:text-ink"
                }`
              }
            >
              <item.icon size={15} strokeWidth={1.9} />
              {item.shortLabel}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  );
}