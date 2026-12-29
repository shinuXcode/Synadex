# Open-Source Notices & Evaluation Register

> **Phase 1 Status:** Core Web Foundation packages below are installed and verified in `package.json` workspaces. No Phase 2–11 packages are bundled yet.
> This document records both installed dependencies and evaluated future candidates required by `docs/SYNADEX_MASTER.md` §7.

---

## 1. Currently Installed Dependencies (Phase 1 Web Foundation)

| Package | Workspace(s) | Version Range | License | Purpose |
|---|---|---|---|---|
| `react` / `react-dom` | `@synadex/web`, `@synadex/ui` (peer) | `^19.0.0` | MIT | UI framework |
| `vite` / `@vitejs/plugin-react` | root dev | `^6.2.2` / `^4.3.4` | MIT | Bundler, HMR, code splitting |
| `vite-plugin-pwa` | root dev | `^0.21.1` | MIT | Workbox offline service worker & PWA manifest |
| `tailwindcss` / `@tailwindcss/vite` | `@synadex/web` | `^4.0.14` | MIT | CSS utilities bound to Synadex CSS custom properties |
| `lucide-react` | `@synadex/ui`, `@synadex/web` | `^0.483.0` | ISC | Tree-shakable vector icon system |
| `zustand` | `@synadex/web` | `^5.0.3` | MIT | Lightweight client state store |
| `zod` | `@synadex/shared`, `@synadex/sync` | `^3.24.2` | MIT | Runtime validation for schemas & backups |
| `@sqlite.org/sqlite-wasm` | `@synadex/database` | `^3.49.1-build1` | Public Domain | Primary Web SQLite OPFS (`opfs-sahpool`) engine |
| `dexie` | `@synadex/database` | `^4.0.11` | Apache-2.0 | IndexedDB fallback engine |
| `motion` | `@synadex/ui`, `@synadex/web` | `^15.0.3` | MIT | Declarative spring transitions, `layoutId` indicators, `MotionConfig` |
| `gsap` | `@synadex/ui`, `@synadex/web` | `^3.15.1` | Standard 'no charge' license | Choreographed entrance stagger & tabular numeric counters |
| `lenis` | `@synadex/ui`, `@synadex/web` | `^1.3.32` | MIT | Optional smooth scroll (disabled on reduced-motion / low-resource) |
| `@formkit/auto-animate` | `@synadex/ui`, `@synadex/web` | `^0.11.0` | MIT | Zero-config list/grid reflow transitions |
| `@fontsource/newsreader` | `@synadex/web` | latest | OFL-1.1 | Self-hosted offline editorial display serif font (`latin` subset) |
| `@fontsource/instrument-sans` | `@synadex/web` | latest | OFL-1.1 | Self-hosted offline geometric humanist UI font (`latin` subset) |
| `@fontsource/jetbrains-mono` | `@synadex/web` | latest | OFL-1.1 | Self-hosted offline tabular monospace font (`latin` subset) |
| `katex` | `@synadex/web` | installed | MIT | Offline math typesetting (Questions, Notes, Formulas) |
| `ts-fsrs` | `@synadex/web` | installed | MIT | FSRS spaced-repetition scheduler |
| `cytoscape` | `@synadex/web` | installed | MIT | Lazy-loaded 2D knowledge graph |
| `perfect-freehand` | `@synadex/web` | installed | MIT | Pressure-sensitive offline freehand ink canvas |
| `typescript` | root dev | `^5.8.2` | Apache-2.0 | Strict TypeScript compiler |
| `eslint` / `typescript-eslint` | root dev | `^9.22.0` / `^8.26.1` | MIT | Linting & quality checks |
| `vitest` / `@testing-library/react` / `fake-indexeddb` / `jsdom` | root dev | see `package.json` | MIT / Apache-2.0 | Unit & component tests |
| `@playwright/test` / `@axe-core/playwright` | root dev | `^1.51.1` / `^4.10.2` | Apache-2.0 / MPL-2.0 | E2E, offline, responsive, and WCAG 2.2 AA tests |

---

## 2. Evaluated Candidate Foundations (Approved for Future Phases)

| Package / Project | Domain | License | Zero-Cost / Commercial OK? | Notes & Planned Usage | Target Phase |
|---|---|---|---|---|---|
| `react` / `react-dom` | UI Framework | MIT | Yes | Lightweight component ecosystem; React 18/19 with strict lazy loading | P1 |
| `typescript` | Language | Apache-2.0 | Yes | Shared strict typing across core, packages, and apps | P1 |
| `vite` | Bundler / Dev Server | MIT | Yes | Fast HMR, optimal tree-shaking & code splitting for low-end devices | P1 |
| `vite-plugin-pwa` | Offline PWA / SW | MIT | Yes | Workbox-powered offline shell, precaching, installable PWA | P1 |
| `tailwindcss` | Styling / Design Tokens | MIT | Yes | Zero-runtime CSS utilities bound to Synadex CSS custom properties | P1 |
| `lucide-react` | Icon System | ISC | Yes | Consistent, tree-shakable vector icons | P1 |
| `zustand` | Client UI State | MIT | Yes | Tiny (~1 kB) modular state store; no boilerplate overhead | P1 |
| `zod` | Schema Validation | MIT | Yes | Runtime validation for exam packs, imports, settings, backup, plugin manifests | P1 |
| `dexie` | IndexedDB Wrapper (Web fallback) | Apache-2.0 | Yes | Reliable IndexedDB abstraction for browsers lacking OPFS/COOP/COEP headers | P1 |
| `@sqlite.org/sqlite-wasm` | SQLite WASM + OPFS (`opfs-sahpool` Web primary SOT) | Public Domain (SQLite) | Yes | Unified SQL schema parity with native SQLite; no COOP/COEP required with `opfs-sahpool` | P1 |
| `sqlx` / `tauri-plugin-sql` | Native Desktop SQLite | MIT / Apache-2.0 | Yes | Native SQLite persistence inside deferred Tauri v2 desktop builds | P11A |
| `@tauri-apps/api` (Tauri v2) | Desktop Shell (Deferred) | MIT / Apache-2.0 | Yes | Small binaries & low RAM vs Electron for older laptops | P11A |
| `@capacitor/core` (Capacitor) | Mobile Shell (Android/iOS, Deferred) | MIT | Yes | Mature Android plugin ecosystem for native Focus Shield (Kotlin) | P11B |
| `@capacitor-community/sqlite` | Native Mobile SQLite (Deferred) | MIT | Yes | Native SQLite avoiding WebView storage eviction; optional SQLCipher requires BSD attribution | P11B |
| `@tanstack/react-virtual` | List Virtualization | MIT | Yes | Smooth rendering for 10,000+ question banks on low-RAM Android | P1/P3 |
| `recharts` | Charts & Analytics | MIT | Yes | Composable React charts for dashboard & post-test analytics | P2/P4 |
| `katex` | Math Typesetting | MIT | Yes | Zero-runtime-dependency fast math rendering for JEE/NEET/GATE | P3 |
| `ts-fsrs` (`open-spaced-repetition`) | Spaced Repetition | MIT | Yes | Official TS FSRS implementation (supports modern FSRS parameters) | P4 |
| `pdfjs-dist` (Mozilla PDF.js) | PDF Rendering | Apache-2.0 | Yes | Local offline PDF rendering in Study Library & annotation layer; preserve Apache-2.0 notice | P6 |
| `perfect-freehand` | Handwriting / Stylus Ink | MIT | Yes | Lightweight pressure-sensitive stroke geometry for built-in notes fallback | P6 |
| `@excalidraw/excalidraw` | Optional Diagram Canvas | MIT | Yes | Optional lazy-loaded diagram/sketch board (evaluate bundle size before adopting) | P6 |
| `cytoscape` | Knowledge Graph (2D) | MIT | Yes | Mature 2D graph layout & traversal for Knowledge Graph | P4 |
| `@xyflow/react` | Node/Rule Flow Builder | MIT | Yes | Evaluated for `WHEN → IF → THEN` automation builder (MIT code; keep attribution badge unless licensed) | P9 |
| `ollama` (external local daemon) | Local Desktop AI | MIT | Yes | Optional user-installed local LLM runtime; never bundled | P7 |
| `@mlc-ai/web-llm` | Optional Browser Local AI | Apache-2.0 | Yes | Optional WebGPU-only local inference; lazy loaded, gated by capability check. **Model weights carry separate licenses.** | P7 |
| `three` | Optional 3D Engine | MIT | Yes | Strictly lazy-loaded for Showcase hero and optional Simulations / 3D Graph on capable GPUs | P9/P10 |
| `vitest` / `@testing-library/react` / `@playwright/test` | Testing | MIT / Apache-2.0 | Yes | Unit, component, offline, responsive, and E2E testing | P1 |

---

## 3. Rejected / Not Adopted Candidates

| Package / Project | Reason for Rejection |
|---|---|
| `tldraw` (`tldraw` SDK) | **Rejected.** Source-available custom SDK license requires a paid commercial license key for production deployment — conflicts with zero-cost-first rule (`SYNADEX_MASTER.md` §2). Use `perfect-freehand` (MIT) and/or `@excalidraw/excalidraw` (MIT) instead. |
| Electron | **Rejected.** Excessive idle RAM (~150–300 MB+) and large installer footprint (~100+ MB) conflict with older laptop & low-storage targets (`SYNADEX_MASTER.md` §30). Prefer Tauri v2. |
| Mandatory cloud DBs (Firebase / Supabase SaaS default) | **Rejected.** Conflicts with zero-cost-first, no-account, offline-first, and local data ownership mandates (`SYNADEX_MASTER.md` §2). |

---

## 4. Attribution & Verification Process

Before adding any dependency in Phases 1–11:
1. Verify current license via package manifest and upstream repository.
2. Confirm compatibility with zero-cost-first distribution.
3. Evaluate bundle size, maintenance status, mobile WebView compatibility, and security/privacy behavior.
4. Record exact version, license text/link, and any modifications here and expose them inside the in-app **About → Third-Party Licenses** screen.
5. Note on AI models: Framework licenses (Ollama/WebLLM) do **not** cover downloaded model weights (e.g., Llama, Gemma, Qwen, Phi). Always display each model's license card to the user before download.
