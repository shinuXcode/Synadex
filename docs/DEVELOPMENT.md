# Synadex — Development Guide

## Monorepo Layout
- `packages/shared` — UUIDv7, Zod schemas (`entity_records`), device capabilities, i18n (`en`, `hi`, `hi-Latn`), 20-topic offline manual.
- `packages/database` — Schema v2, `SQLiteWasmAdapter` (`opfs-sahpool` dedicated Web Worker), `DexieAdapter` fallback.
- `packages/sync` — SHA-256 + optional PBKDF2/AES-GCM-256 backups, `TtlCache`, `CircuitBreaker`, `RateLimiter`, `fetchWithFailover`.
- `packages/core` — Domain engines + lazy subpaths (`./packs`, `./phase9`, `./admin`, `./job-queue`) + `bulkImportWorker.ts`.
- `packages/ui` — *Graphite & Paper* design system (`tokens.css` 1.618 ratio, `Primitives`, `Motion`, `States` incl. `HoldToConfirmButton`, `AIGeneratedBadge`).
- `apps/web` — Offline PWA (`vite-plugin-pwa`).
- `apps/showcase` — 18-page static SEO website (`scripts/generate-showcase.mjs`).

## Core Commands
```bash
npm run dev           # Vite dev server
npm run typecheck     # tsc -b strict check across all workspaces
npm run lint          # ESLint
npm test              # Vitest unit & component tests
npm run build         # Production build -> apps/web/dist
npm run check:bundle  # Enforce ≤ 200 KB gzip core shell budget
npm run test:e2e      # Playwright E2E + axe-core WCAG 2.2 AA
```

## Budget Guardrail
The eager core shell must stay **`≤ 200 KB gzip`**. Keep new domain engines and heavy libraries (PDF.js, Cytoscape, KaTeX, `ts-fsrs`, simulations, admin console) behind dynamic imports or subpath exports.
