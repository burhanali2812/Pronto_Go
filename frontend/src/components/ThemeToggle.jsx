import { Moon, Sun } from "lucide-react";
import { useTheme } from "../utils/theme.js";

// Sun/moon button that switches between light and dark mode. `onDark` styles it for the indigo hero panels.
export default function ThemeToggle({ className = "", onDark = false }) {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={`group grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-colors ${onDark ? "border-white/20 bg-white/12 text-white hover:border-white/40" : "border-line bg-surface/70 text-ink-secondary hover:border-brand-200 hover:text-ink"} ${className}`}
    >
      {dark ? (
        <Sun aria-hidden="true" className="h-5 w-5 transition-transform duration-300 group-hover:rotate-45" />
      ) : (
        <Moon aria-hidden="true" className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-12" />
      )}
    </button>
  );
}
