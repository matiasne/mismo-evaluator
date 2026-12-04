import { defineConfig } from "vitest/config";

// Resolves the "@/" imports the app's own files use, so route handlers can be tested.
export default defineConfig({ resolve: { tsconfigPaths: true } });
