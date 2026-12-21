# Tech stack

What the project actually uses, as of 2026-12-21. Checked against package.json and real imports in src/, not just what is declared.

## Runtime

- React 19 + React DOM, TypeScript 7, Vite 8.
- Zustand for state (src/stores, src/store).
- Zod for schemas and share-code validation.
- Base UI React (@base-ui/react) for primitives, with a small local components/ui layer (button, chart, dropdown-menu, input, select, skeleton, sonner, tooltip).
- Recharts for charts, Sonner for toasts.
- @tanstack/react-virtual for long lists.
- d3-geo + topojson-client with us-atlas and world-atlas for the maps; world-countries for country data.
- @tabler/icons-react for icons - this is the icon set, even though components.json says "lucide" (lucide is not installed).
- Fonts via Fontsource: Barlow Condensed, Chakra Petch, Inter, JetBrains Mono, Share Tech Mono.
- Styling: Tailwind 4 (@tailwindcss/vite), class-variance-authority, clsx, tailwind-merge, tw-animate-css.

## UI language

- The design system is the SHD kit in src/components/shd/kit, governed by the shd-interface skill and AGENTS.md. Not a third-party design system.
- components.json is a shadcn config (style base-nova) and lists a ReUI registry URL. That registry line is reference only: ReUI is NOT used - no @reui dependency and no components/reui folder.

## Testing and tooling

- Vitest 5 + Testing Library (react, jest-dom, user-event) in jsdom; vitest-axe and axe-core for accessibility checks.
- Playwright for browser tests (desktop and phone).
- Biome for lint/format, tsc -b for type checking, vite build plus scripts/check-bundle-size.ts for the bundle budget.

## Declared but unused (verified: zero imports in src/)

- @dnd-kit/core, modifiers, sortable, utilities
- pixi.js
- @tanstack/react-table
- next-themes

The design branch design/iteration-dec19 already removes the dnd-kit packages, @tanstack/react-table and pixi.js from package.json.
