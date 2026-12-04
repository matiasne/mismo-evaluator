# gotcha

Something non-obvious that failed or must be kept in mind to avoid repeating (bugs, surprises, lessons).

## Theme attribute on html is reset by React in development

What: The dark theme is `data-theme="dark"` on `<html>`, set before first paint by an inline script in the root layout; in `next dev`, Strict Mode's remount strips that attribute, so `useTheme` keeps its own value (seeded from localStorage, like the script) and re-applies it in a `useLayoutEffect` · Why: reading the theme back from `<html>` loses a saved dark choice in dev, and loses the in-visit choice when storage is blocked · Where: lib/themeStore.ts, lib/theme.ts, app/layout.tsx · Learned: the bundled Next guide node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md is the documented pattern for pre-paint client state

## Renaming or removing a route breaks typecheck through stale dev types

What: `tsconfig.json` includes `.next/dev/types`, which `next dev` generates with an import per route; after a route folder is renamed or deleted, `npm run typecheck` fails with "Cannot find module …/route.js" until `next dev` runs again or `.next/dev/types` is deleted (it is a gitignored cache) · Why: `next build` regenerates `.next/types` but not the dev copy · Where: tsconfig.json, .next/dev/types/validator.ts · Learned: renaming app/api/evaluate-haiku to app/api/evaluate-claude
