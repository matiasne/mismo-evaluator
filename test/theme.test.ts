import { describe, expect, it } from "vitest";
import { parseTheme, THEME_KEY, THEME_SCRIPT } from "../lib/theme";

/** Runs the pre-paint script against a stub document and storage; returns the data-theme it set. */
function runScript(getItem: (key: string) => string | null): string | undefined {
  const document = { documentElement: { dataset: {} as Record<string, string> } };
  new Function("document", "localStorage", THEME_SCRIPT)(document, { getItem });
  return document.documentElement.dataset.theme;
}

describe("theme", () => {
  it("is light unless dark was chosen", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme(null)).toBe("light");
    expect(parseTheme("purple")).toBe("light");
  });

  it("applies a saved dark choice before paint and nothing else", () => {
    expect(runScript((key) => (key === THEME_KEY ? "dark" : null))).toBe("dark");
    expect(runScript(() => "light")).toBeUndefined();
    expect(runScript(() => null)).toBeUndefined();
  });

  it("stays light without errors when storage is blocked", () => {
    expect(
      runScript(() => {
        throw new Error("SecurityError");
      }),
    ).toBeUndefined();
  });
});
