import { useSyncExternalStore } from "react";

// Light/dark theme. The choice is saved on this device; with no saved choice the system setting is used.
// index.html applies the same rule before React loads, so pages never flash the wrong colours.
const KEY = "prontogo-theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function saved() {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

function current() {
  return saved() ?? (media.matches ? "dark" : "light");
}

function apply() {
  const theme = current();
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0f0e1a" : "#2563EB");
  listeners.forEach((fn) => fn());
}

media.addEventListener("change", () => {
  if (!saved()) apply();
});
window.addEventListener("storage", (e) => {
  if (e.key === KEY) apply();
});

export function setTheme(theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // storage blocked: still switch for this visit
    document.documentElement.classList.toggle("dark", theme === "dark");
  }
  apply();
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => document.documentElement.classList.contains("dark") ? "dark" : "light");
  return { theme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") };
}

apply();
