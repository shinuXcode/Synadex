# Synadex

A zero-cost, offline-first, local-first intelligent study operating system for Indian competitive examinations and school education.

> **Current Version:** `0.1.0` — **Web Core Phases P1–P10 Complete & Verified** (P11A/P11B native packaging deferred — toolchains not installed on build host)  
> **License:** [MIT](./LICENSE) · **Progress:** [`docs/PROGRESS.md`](./docs/PROGRESS.md) · **Revival Context:** [`docs/chat-context-summary.md`](./docs/chat-context-summary.md)

## What is working in Web Core (P1–P10)
- **Web-first modular monolith & Graphite & Paper UI** (`React` + `TypeScript` + `Vite` + `vite-plugin-pwa`, self-hosted offline fonts `Newsreader`, `Instrument Sans`, `JetBrains Mono`, lazy `gsap` / `lenis` / `motion` / `@formkit/auto-animate`, WCAG 2.2 AA baseline)
- **Single-active-engine local storage (Schema v2)** (`@sqlite.org/sqlite-wasm` dedicated Web Worker using `opfs-sahpool` primary + `dexie` IndexedDB fallback, Web Lock tab coordination, zero dual-write, fail-safe recovery, atomic migration, `entity_records` collection table)
- **Verified portable backup & restore** (SHA-256 `.synadex-backup.json`, optional `PBKDF2` + `AES-GCM-256` encryption, Restore Preview, merge/replace, single-record delete, full local wipe)
- **All 22 live, toggleable modules across 8 lazy-loaded domain views** (`StudyHubView`, `PracticeView`, `MasteryView`, `FocusView`, `LibraryView`, `AssistantView`, `EcosystemView`, `AdvancedView`) covering P2–P9
- **Standalone showcase site (P10):** `apps/showcase/` (`index.html`, `robots.txt`, `sitemap.xml`, `vercel.json`) — zero fake stats/testimonials
- **Core screens:** 12-step skippable Onboarding, 18-category searchable Settings, About Synadex, offline searchable User Manual, `Ctrl+K` / `Cmd+K` Command Center, In-app Notifications

## Deferred / Honest Limitations
- **Native desktop (`Tauri v2`, P11A) & mobile (`Capacitor`, P11B) packaging:** deferred — `rustc`, `cargo`, `java`, `gradle`, `adb`, and Xcode are not installed on this host (see [`docs/KNOWN_LIMITATIONS.md`](./docs/KNOWN_LIMITATIONS.md)).
- **Snotee integration (`REQ-160`):** optional & unverified behind `ExternalNotesBridge` with zero invented Snotee APIs.
- **Untested environments:** Firefox, WebKit, physical Android/iOS devices, real screen readers (NVDA/TalkBack/VoiceOver), live Ollama/WebLLM endpoints.

## Prerequisites
- Node.js `>= 20` (tested on `v24.24.0`)
- npm `>= 10` (tested on `11.21.3`)

## Commands
```bash
npm install
npm run dev           # start Vite dev server
npm run typecheck     # strict TypeScript project references check
npm run lint          # ESLint across workspaces
npm test              # Vitest unit & component tests
npm run build         # production build (outputs to apps/web/dist)
npm run preview       # serve built apps/web/dist locally (do NOT use `npx serve dist/apps/web`)
npm run check:bundle  # enforce < 200 KB gzip core shell budget
npm run bench:web     # record Phase 1 web bundle baseline
npm run test:e2e      # Playwright E2E, offline, responsive & axe tests
```

## Documentation
- [`docs/PRODUCT_SPEC.md`](./docs/PRODUCT_SPEC.md)
- [`docs/REQUIREMENTS_MATRIX.md`](./docs/REQUIREMENTS_MATRIX.md)
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md)
- [`docs/INTEGRATIONS.md`](./docs/INTEGRATIONS.md)
- [`docs/IMPLEMENTATION_ROADMAP.md`](./docs/IMPLEMENTATION_ROADMAP.md)
- [`docs/TESTING.md`](./docs/TESTING.md)
- [`docs/PROGRESS.md`](./docs/PROGRESS.md)
- [`docs/USER_MANUAL.md`](./docs/USER_MANUAL.md)
- [`OPEN_SOURCE_NOTICES.md`](./OPEN_SOURCE_NOTICES.md)
