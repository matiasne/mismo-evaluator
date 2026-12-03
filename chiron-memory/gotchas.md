# gotcha

Something non-obvious that failed or must be kept in mind to avoid repeating (bugs, surprises, lessons).

## Theme attribute on html is reset by React in development

What: The dark theme is `data-theme="dark"` on `<html>`, set before first paint by an inline script in the root layout; in `next dev`, Strict Mode's remount strips that attribute, so `useTheme` keeps its own value (seeded from localStorage, like the script) and re-applies it in a `useLayoutEffect` · Why: reading the theme back from `<html>` loses a saved dark choice in dev, and loses the in-visit choice when storage is blocked · Where: lib/themeStore.ts, lib/theme.ts, app/layout.tsx · Learned: the bundled Next guide node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md is the documented pattern for pre-paint client state
