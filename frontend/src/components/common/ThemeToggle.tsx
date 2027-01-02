import { useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "aereovia-theme";

/**
 * Light/dark theme toggle.
 *
 * Flips html[data-theme] (the token override layer in index.css) and
 * persists the choice in localStorage. Light is the default; the boot
 * script in index.html applies the stored theme before first paint.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute("data-theme") === "dark",
  );

  const toggle = () => {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Storage unavailable (private mode): theme still applies for the session.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-[2px] p-2 text-ink-soft transition-colors hover:bg-line-soft hover:text-ink"
      aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={dark ? "Modo claro" : "Modo oscuro"}
    >
      {dark ? (
        <Sun size={15} strokeWidth={1.9} aria-hidden />
      ) : (
        <Moon size={15} strokeWidth={1.9} aria-hidden />
      )}
    </button>
  );
}