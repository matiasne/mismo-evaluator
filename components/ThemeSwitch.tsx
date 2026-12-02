"use client";

import { useTheme } from "@/lib/themeStore";

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button type="button" role="switch" aria-checked={dark} className="theme-switch" onClick={() => setTheme(dark ? "light" : "dark")}>
      Dark mode
      <span className="theme-switch-track" aria-hidden="true" />
    </button>
  );
}
