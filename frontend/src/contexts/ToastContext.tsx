import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

/**
 * Global toast notifications.
 *
 * Rendered by the ToastProvider (top-right, above the modals at z-[60])
 * and controlled through useToast(). Toasts auto-dismiss after a few
 * seconds and stack at most three at a time; the close button dismisses
 * immediately. Persistent/actionable errors keep their inline UI (page
 * banners with retry, form error blocks): the toast is the transient
 * global signal that something failed.
 */

type ToastTone = "danger" | "success" | "info" | "warning";

interface ToastEntry {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  toastError: (message: string) => void;
  toastSuccess: (message: string) => void;
  toastWarning: (message: string) => void;
  toastInfo: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const AUTO_DISMISS_MS = 5_000;
const MAX_VISIBLE = 3;

const TONE_STYLES: Record<
  ToastTone,
  { panel: string; icon: typeof Info; iconClass: string }
> = {
  danger: {
    panel: "border-red-200 bg-red-50 text-red-600",
    icon: XCircle,
    iconClass: "text-danger",
  },
  success: {
    panel: "border-emerald-200 bg-emerald-50 text-emerald-600",
    icon: CheckCircle2,
    iconClass: "text-success",
  },
  warning: {
    panel: "border-amber-200 bg-amber-50 text-amber-700",
    icon: AlertTriangle,
    iconClass: "text-warning",
  },
  info: {
    panel: "border-blue-200 bg-blue-50 text-blue-700",
    icon: Info,
    iconClass: "text-accent",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current;
      nextId.current += 1;
      setToasts((prev) => [...prev.slice(-(MAX_VISIBLE - 1)), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      toastError: (message: string) => push("danger", message),
      toastSuccess: (message: string) => push("success", message),
      toastWarning: (message: string) => push("warning", message),
      toastInfo: (message: string) => push("info", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-4 z-[60] flex w-[min(92vw,360px)] flex-col gap-2"
      >
        {toasts.map((toast) => {
          const tone = TONE_STYLES[toast.tone];
          const Icon = tone.icon;
          return (
            <div
              key={toast.id}
              role="alert"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-[4px] border px-3.5 py-3 shadow-md ${tone.panel}`}
            >
              <Icon size={16} className={`mt-0.5 shrink-0 ${tone.iconClass}`} />
              <p className="min-w-0 flex-1 text-xs font-medium leading-relaxed">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label={"Cerrar notificaci\u00f3n"}
                className="mt-0.5 shrink-0 cursor-pointer text-current opacity-60 transition-opacity hover:opacity-100"
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}