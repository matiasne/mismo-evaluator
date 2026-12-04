# decision

A technical decision that was made and WHY (which alternatives were discarded).

## Dark theme uses a navy label on the blue accent

- **What:** In the dark palette `--accent` is a light blue (#5b9bff) and `--accent-ink` is overridden to navy (#0a1220), so the primary button has a dark label. In light mode the label stays white on a darker blue (#1f5bd6).
- **Why:** White on a blue light enough to stand out on navy panels falls below WCAG AA (about 3:1). A dark label keeps the button bright and gives about 6.8:1. Links (`--link`) use a teal-blue next to the royal-blue accent so a link isn't mistaken for the primary button.
- **Where:** app/globals.css
- **Learned:** 2026-12-04, blue palette work order
