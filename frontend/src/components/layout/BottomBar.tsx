/** Bottom status bar: version/demo notice + demo mode indicator. */
export function BottomBar() {
  return (
    <footer className="relative z-20 flex h-12 shrink-0 items-center gap-3 border-t border-line bg-surface px-4 lg:px-6">
      <p className="hidden min-w-0 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft sm:block">
        Prototipo v0.1.0 · Datos ficticios · Sin conexión a drones ni sistemas reales
      </p>
      <p className="min-w-0 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft sm:hidden">
        v0.1.0 · Demo
      </p>

      {/* Demo mode indicator (decorative) */}
      <span className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-[3px] border border-ink-soft/60 bg-surface/60 px-2.5 py-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-ink-soft">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-success/60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
        </span>
        Modo demostración
      </span>
    </footer>
  );
}
