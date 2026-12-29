# Synadex — Full Chat Context & Revival Summary (v1.0-rc Web Core)

> **Updated:** 2026-12-30T00:25+05:30
> **GitHub Remote:** `https://github.com/shinuXcode/Synadex` (Private · initial push `edd019e`, 142 files; P9, P10, `ig.odt`, Admin Center & release docs are **local only — NOT pushed** per user instruction)
> **Purpose:** Drop this file into a fresh chat window to revive the complete, **100% honest, verified** state of `/home/sadab/Desktop/Synadex`.

---

## 1. Project Identity & Hard Constraints

- **Repo:** `/home/sadab/Desktop/Synadex` (Linux, Node v24, MIT License)
- **Authoritative Specs:** `docs/SYNADEX_MASTER.md` (WHAT) & `docs/AGENT_RULES.md` (HOW)
- **Non-negotiable Rules:**
  - Zero-cost-first (no mandatory paid APIs, cloud DBs, accounts, subscriptions)
  - Offline-first local ownership (single active storage engine, NEVER dual-write SQLite + Dexie)
  - Zero fake buttons, zero placeholder dashboards, zero hardcoded analytics, zero fabricated PYQs/percentiles/testimonials
  - Snotee (`shinuXcode/Snote`) strictly optional behind `ExternalNotesBridge` — **zero invented Snotee APIs**
  - Honest platform boundaries (Web/PWA cannot block OS apps/tabs or run hidden closed-app background crawlers)
  - Core JS/CSS shell budget: **`≤ 200 KB gzip`** (`scripts/check-bundle.mjs`)

---

## 2. Verified Current Architecture

### Workspaces
- `packages/shared` — UUIDv7, Zod schemas (incl. `entity_records`), device capabilities, i18n (`en`, `hi`, `hi-Latn`), 20-topic offline manual
- `packages/database` — Schema v2 (`entity_records`), `DexieAdapter` (IndexedDB fallback), `SQLiteWasmAdapter` + dedicated Web Worker RPC (`sqlite-opfs-worker-entry.ts` using `opfs-sahpool` VFS, no COOP/COEP headers needed)
- `packages/sync` — Canonical SHA-256 backup archives, PBKDF2 + AES-GCM-256 optional encryption, `sha256Hex()`, merge/replace restore
- `packages/core` — Lean core barrel + **2 lazy subpath exports** keeping the core shell under budget:
  - `@synadex/core` — modules, settings, onboarding, notifications, search, diagnostics, `domains.ts` (4 starter packs, 14 Q types, 12 practice modes, 18 real metrics, RFC-4180 CSV parser, dimensional checker, rescheduler, ICS, filter-list parser, PBKDF2 PIN hash, safe algo tracers), `analytics.ts` (17 metrics, 11 chart types, 10 starter formulas, 11-node KG), `phase25.ts`, `crawler.ts` (data/storage caps, `AbortSignal`, short batch-2 skip, 24-entry official directory, `isSafeHttpUrl`), `phase6.ts`, `phase7.ts` (16 §18 AI capabilities × EN/HI/Hinglish × 3 difficulty levels, WebGPU probe & catalog, consent guard, 10-step §18 gated Logic Trainer), `bulkImportWorker.ts` (lint/typecheck clean; not yet wired into `PracticeView.tsx`)
  - **`@synadex/core/packs`** (`packs.ts`, lazy chunk `5.50 KB gzip`) — **21 schema-validated `EXPANDED_EXAM_PACKS`** + **16 `EXPANDED_FORMULA_PACKS`**
  - **`@synadex/core/phase9`** (`phase9.ts`, lazy inside `AdvancedView`) — **9 analytical simulation engines**, **10 coding workspace tools** (zero `eval()`), **9 starter automation rules**, **SHA-256 + optional HMAC-SHA256 `.synadex-pack` bundles**
- `packages/ui` — **"Graphite & Paper" Monograph** design system (warm obsidian dark, cotton paper light, high-contrast `#000`/`#fff`), `AIGeneratedBadge` (`--sx-status-warning`/`--sx-status-success`), `SpotlightCard`, `HairlineFigure`, `AnimatedTabs`, `CountUpMetric`, `Dialog`, `RevealBlock`, 5 mandatory UI states
- `apps/web` — Offline PWA (`vite-plugin-pwa`, 76 precached entries), hooks (`useEntityCollection` + write-only **`useEntityWriter`**), lazy routes:
  - `StudyHubView.tsx` (**P2** + live `Resource Updates (REQ-053)` dashboard widget)
  - `PracticeView.tsx` (**P3**: 14 Q types, 12 modes, 50-row Load More, crash-safe CBT, 18 real metrics, mistake notebook w/ screenshots & ink attach; *caveats:* worker CSV wiring & multi-section timers pending)
  - `MasteryView.tsx` (**P4**: 7-format FSRS, 10 starter + 16 expanded CC0 formulas, 17 metrics + 11 charts, dynamic non-JEE Cytoscape KG)
  - `FocusView.tsx` (**P5**: 10 modes, custom CRUD profiles, persistent PBKDF2 lock + delay + allowlist + recovery, 4-prompt reflection, 8 metrics)
  - `LibraryView.tsx` + lazy `PdfReaderPanel.tsx` (**P6**: offline `pdfjs-dist` `135.24 KB gzip`, 12 types, Books tab, SVG ink canvas, Connect/Snotee notice, BYOC 7-provider + conflict resolver, ICS `RRULE`)
  - `AssistantView.tsx` (**P7**: `16.78 KB gzip`, persisted 10-step §18 gated Logic Trainer w/ mobile 5×2 stepper & unmount flush, 16 multilingual capabilities w/ natural HI/Hinglish stems, 4 providers incl. WebGPU probe/license gate & RAM-only API keys, Human Review Gate w/ inline edit & multi-card FSRS promotion)
  - `EcosystemView.tsx` (**P8**: `11.53 KB gzip`, 5 permission modes, 7 controls incl. Data/Storage caps & Download toggle, `Cancel Crawl`, `Show 20 More`, 21 searchable packs, strict `http(s)` URL validation, Calendar Edit/countdown/`.ics`, pinned active exam)
  - `AdvancedView.tsx` + lazy **`KnowledgeGraph3DPanel.tsx`** (`1.94 KB gzip`) (**P9 Audited**: 9 sims w/ `role="img"`, decoupled bio `r`, math `Probe x`, all 8 VSEPR, keyboard-orbit Tier-gated 3D KG, 10 coding tools w/ dynamic flowcharts & persisted progress, 9 starter + custom rules w/ Edit/Toggle/Revoke/Confirm-Delete/Clear-Log, real DB-backed `.synadex-pack` + 9 `PACK_TYPES` + file upload + confirm import, full §36 plugin registry)
- `apps/showcase` — **P10** standalone Vercel-ready static showcase (`scripts/generate-showcase.mjs` → **18 HTML pages** + `sitemap.xml`/`robots.txt` w/ `example.invalid` placeholder + JSON-LD + `assets/{styles.css,showcase.js,og-card.svg}` + 3 real Light Mode `screenshots/*.png` + `vercel.json`). Verified by `tests/e2e/phase10-showcase.spec.ts` (`2/2` PASS, `0` broken links, `0` `axe-core` AA violations, `0` 360px overflow).

---

## 3. Latest Verified Numbers (2026-12-29)

- `npm run typecheck` (`tsc -b`): **PASS (`0` errors)**
- `npx eslint` (touched P7/P8/P9 files): **PASS (`0` errors, `0` warnings)**
- `npm test` (Vitest): **PASS (`12/12` files, `59/59` tests)**
- `npm run build`: **PASS (`76` PWA precached entries, `4077.06 KiB`)**
- `npm run check:bundle`: **PASS (`194.5 KB / 200 KB gzip` core shell — `5.5 KB` headroom)**
- Playwright E2E (Chromium, Light Mode + `axe-core` WCAG 2.2 AA): `all-phases` (`24.8s`), `phase7-light-proof` (`14.8s`), `phase8-full-audit` (`14.0s`), `phase8-proof` (`7.5s`), `phase9-proof` (`7.0s`) — **ALL PASS (`0` critical/serious `axe` violations, `0` `pageerror`s)**
- Visually inspected PNG proofs in `test-results/proof-*.png`.

---

## 4. Remaining / Deferred Items (Honest List)

- **GitHub push pending for P9 + doc updates** (`edd019e` is on `main` at `https://github.com/shinuXcode/Synadex`).
- **Minor P2–P4 polish:** wire `bulkImportWorker.ts` into `PracticeView.tsx` (`REQ-083`), independent per-section CBT timers (`REQ-090`), mouse drag-drop widget reorder (`REQ-050`), live mic/audio recorder UI (`REQ-111`).
- **P10 expansion:** 18 sub-pages, 11 interactive demos, real domain replacing `example.invalid`, live Vercel deploy.
- **P11A (Tauri v2 Desktop) & P11B (Capacitor Android/iOS):** No Rust/Android/Xcode toolchain on host.
- **Cross-browser/device QA:** Firefox, WebKit, physical Android/iOS, screen readers (NVDA/TalkBack/VoiceOver).
- **Snotee (`REQ-160`):** `https://github.com/shinuXcode/Snote` is publicly visible — ready to inspect if user wants to unblock integration.

---

## 5. Revival Prompt for Next Chat

> Read `/home/sadab/Desktop/Synadex/docs/chat-context-summary.md`, `docs/PROGRESS.md`, and `docs/AGENT_RULES.md`. Private repo is live at `https://github.com/shinuXcode/Synadex` (`edd019e`). Phases P0–P9 Web Core are built & verified in Light Mode + `axe-core` (`194.5 KB / 200 KB gzip` core shell, `59/59` Vitest, `76` PWA entries, lazy `@synadex/core/packs` & `@synadex/core/phase9` + `KnowledgeGraph3DPanel`). Next options: commit & push P9 + docs to GitHub, complete P10 showcase + Vercel deploy, inspect public `shinuXcode/Snote` for `REQ-160`, wire `bulkImportWorker.ts` into `PracticeView.tsx`, or run Firefox/WebKit/device QA.
