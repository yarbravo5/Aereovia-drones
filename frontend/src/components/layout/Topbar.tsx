import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, LogOut, Settings, User } from "lucide-react";
import { NAV_ITEMS } from "../../routes/navigation";
import { NOTIFICATIONS } from "../../mocks/users";
import { formatDateTime } from "../../utils/format";
import { useAuth } from "../../contexts/AuthContext";
import { ThemeToggle } from "../common/ThemeToggle";

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  warehouse_keeper: "Almacenista",
  planner: "Planificador",
  auditor: "Auditor",
  requester: "Solicitante",
};

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "?";
  const second = parts.length > 1 ? parts[1][0] : "";
  return (first + second).toUpperCase();
}

/** Top navigation: mirror-glass brand bar + notifications + user session + section buttons. */
export function Topbar() {
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const { user, logout } = useAuth();
  const session = user
    ? {
        name: user.full_name,
        role: ROLE_LABELS[user.role] ?? user.role,
        initials: initialsOf(user.full_name),
      }
    : { name: "Invitado", role: "Sin sesión", initials: "?" };
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  // Close both dropdowns when clicking outside them or pressing Escape.
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (
        !notifRef.current?.contains(e.target as Node) &&
        !userRef.current?.contains(e.target as Node)
      ) {
        setNotifOpen(false);
        setUserOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setUserOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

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

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              className="relative rounded-[2px] p-2 text-ink-soft transition-colors hover:bg-line-soft hover:text-ink"
              onClick={() => {
                setNotifOpen((v) => !v);
                setUserOpen(false);
              }}
              aria-label="Notificaciones"
              aria-haspopup="menu"
              aria-expanded={notifOpen}
            >
              <Bell size={15} strokeWidth={1.9} />
              <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-[2px] bg-danger px-0.5 text-danger-contrast font-mono text-[8px] font-bold">
                {NOTIFICATIONS.length}
              </span>
            </button>
            {notifOpen ? (
              <div className="absolute top-full right-0 z-30 mt-2 w-80 overflow-hidden rounded-[4px] border border-line bg-surface av-menu-enter">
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
          <div className="relative" ref={userRef}>
            <button
              type="button"
              className="flex items-center gap-2 rounded-[2px] py-1 pl-1 pr-1.5 transition-colors hover:bg-line-soft"
              onClick={() => {
                setUserOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-haspopup="menu"
              aria-expanded={userOpen}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-[3px] bg-primary font-mono text-[10px] font-semibold text-white">
                {session.initials}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block text-[11px] font-semibold leading-tight text-ink">
                  {session.name}
                </span>
                <span className="block font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-soft">
                  {session.role}
                </span>
              </span>
              <ChevronDown size={13} className="text-ink-soft" />
            </button>
            {userOpen ? (
              <div className="absolute top-full right-0 z-30 mt-2 w-44 overflow-hidden rounded-[4px] border border-line bg-surface av-menu-enter py-1">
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
                  onClick={() => {
                    setUserOpen(false);
                    logout();
                    navigate("/login");
                  }}
                >
                  <LogOut size={13} />
                  Cerrar sesión
                </button>
              </div>
            ) : null}
          </div>
        </div>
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
