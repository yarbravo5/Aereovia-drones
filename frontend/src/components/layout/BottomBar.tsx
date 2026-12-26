import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ChevronUp, LogOut, Settings, User } from "lucide-react";
import { NOTIFICATIONS } from "../../mocks/users";
import { formatDateTime } from "../../utils/format";

const CURRENT_USER = {
  name: "Ana María Torres",
  role: "Administradora (demo)",
  initials: "AT",
};

/** Bottom status bar: version/demo notice + notifications + user session. */
export function BottomBar() {
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  return (
    <footer className="relative z-20 flex h-12 shrink-0 items-center gap-3 border-t border-line bg-surface px-4 lg:px-6">
      <p className="hidden min-w-0 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft sm:block">
        Prototipo v0.1.0 · Datos ficticios · Sin conexión a drones ni sistemas reales
      </p>
      <p className="min-w-0 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft sm:hidden">
        v0.1.0 · Demo
      </p>

      <div className="ml-auto flex items-center gap-2">
        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            className="relative rounded-[2px] p-2 text-ink-soft transition-colors hover:bg-line-soft hover:text-ink"
            onClick={() => {
              setNotifOpen((v) => !v);
              setUserOpen(false);
            }}
            aria-label="Notificaciones"
          >
            <Bell size={15} strokeWidth={1.9} />
            <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-[2px] bg-danger px-0.5 font-mono text-[8px] font-bold text-white">
              {NOTIFICATIONS.length}
            </span>
          </button>
          {notifOpen ? (
            <div className="absolute bottom-full right-0 z-30 mb-2 w-80 overflow-hidden rounded-[4px] border border-line bg-surface">
              <div className="border-b border-line px-4 py-2.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                Notificaciones (demo)
              </div>
              <ul className="max-h-64 overflow-y-auto">
                {NOTIFICATIONS.map((n) => (
                  <li key={n.id} className="border-b border-line/50 px-4 py-3 last:border-0">
                    <p className="text-[11px] font-semibold text-ink">{n.title}</p>
                    <p className="mt-0.5 text-[11px] text-ink-soft">{n.description}</p>
                    <p className="mt-1 font-mono text-[9px] text-slate-400">
                      {formatDateTime(n.time)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Session */}
        <div className="relative">
          <button
            type="button"
            className="flex items-center gap-2 rounded-[2px] py-1 pl-1 pr-1.5 transition-colors hover:bg-line-soft"
            onClick={() => {
              setUserOpen((v) => !v);
              setNotifOpen(false);
            }}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[3px] bg-primary font-mono text-[10px] font-semibold text-white">
              {CURRENT_USER.initials}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-[11px] font-semibold leading-tight text-ink">
                {CURRENT_USER.name}
              </span>
              <span className="block font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-soft">
                {CURRENT_USER.role}
              </span>
            </span>
            <ChevronUp size={13} className="text-ink-soft" />
          </button>
          {userOpen ? (
            <div className="absolute bottom-full right-0 z-30 mb-2 w-44 overflow-hidden rounded-[4px] border border-line bg-surface py-1">
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-[11px] text-ink hover:bg-canvas"
                onClick={() => setUserOpen(false)}
              >
                <User size={13} className="text-ink-soft" />
                Perfil
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-[11px] text-ink hover:bg-canvas"
                onClick={() => {
                  setUserOpen(false);
                  navigate("/settings");
                }}
              >
                <Settings size={13} className="text-ink-soft" />
                Configuración
              </button>
              <div className="my-1 border-t border-line/60" />
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-[11px] text-danger hover:bg-red-50"
                onClick={() => setUserOpen(false)}
              >
                <LogOut size={13} />
                Cerrar sesión
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </footer>
  );
}