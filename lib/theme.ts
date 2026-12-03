export type Theme = "light" | "dark";

export const THEME_KEY = "mismo-evaluator:theme:v1";

/** The app is light unless the person chose dark. */
export function parseTheme(raw: string | null | undefined): Theme {
  return raw === "dark" ? "dark" : "light";
}

/**
 * Runs in <head> before first paint (app/layout.tsx), so a saved dark choice never flashes light.
 * Blocked storage throws, and the page stays light.
 */
export const THEME_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
