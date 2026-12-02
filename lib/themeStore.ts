"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { parseTheme, THEME_KEY, type Theme } from "./theme";

const listeners = new Set<() => void>();
/** Kept here rather than read back from <html>, so the choice survives blocked storage and React resetting <html>. */
let current: Theme | undefined;

function readStored(): Theme {
  try {
    return parseTheme(window.localStorage.getItem(THEME_KEY));
  } catch {
    return "light";
  }
}

function apply(theme: Theme): void {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

function getSnapshot(): Theme {
  current ??= readStored();
  return current;
}

function onStorage(event: StorageEvent): void {
  if (event.key !== THEME_KEY) return;
  current = parseTheme(event.newValue);
  apply(current);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function save(theme: Theme): void {
  current = theme;
  apply(theme);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is unavailable (private window): keep the choice for this page only.
  }
  listeners.forEach((listener) => listener());
}

/** The light/dark choice, kept in this browser. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => "light" as const);
  // In development React resets <html> attributes when it remounts; put the theme back before paint.
  useLayoutEffect(() => apply(getSnapshot()), []);
  return { theme, setTheme: save };
}
