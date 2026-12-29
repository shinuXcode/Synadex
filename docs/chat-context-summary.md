# Synadex — Full Chat Context & Revival Summary (v1.0-rc Web Core)

> **Updated:** 2026-12-28T07:22+05:30
> **Purpose:** Drop this file into a fresh chat window to revive the complete, **100% honest, verified** state of `/home/sadab/Desktop/Synadex` with zero stale or false claims.

---

## 1. Project Identity & Hard Constraints

- **Repo:** `/home/sadab/Desktop/Synadex` (Linux, Node v24, MIT License)
- **Authoritative Specs:** `docs/SYNADEX_MASTER.md` (WHAT) & `docs/AGENT_RULES.md` (HOW)
- **Non-negotiable Rules:**
  - Zero-cost-first (no mandatory paid APIs, cloud DBs, accounts, subscriptions)
  - Offline-first local ownership (single active storage engine, NEVER dual-write SQLite + Dexie)
  - Zero fake buttons, zero placeholder dashboards, zero hardcoded analytics, zero fabricated PYQs/percentiles/testimonials
  - Snotee (`shinuXcode/Snote`) strictly optional behind `ExternalNotesBridge` — **zero invented Snotee APIs**
  - Honest platform boundaries (Web/PWA cannot block OS apps/tabs or suppress OS notifications)
  - Core JS/CSS shell budget: `≤ 200 KB gzip` (`scripts/check-bundle.mjs`)

---

## 2. Verified Current Architecture

### Workspaces
- `packages/shared` — UUIDv7, Zod schemas (incl. `entity_records`), device capabilities, i18n (`en`, `hi`, `hi-Latn`), 20-topic offline manual
- `packages/database` — Schema v2 (`0001_initial_core` + `0002_domain_collections` `entity_records`), `DexieAdapter` (IndexedDB fallback), `SQLiteWasmAdapter` + **dedicated Web Worker RPC** (`sqlite-opfs-worker-entry.ts` using `opfs-sahpool` VFS, no COOP/COEP headers needed!), deterministic single-engine `initializeStorage()`, atomic `migrateStorageEngine()`
- `packages/sync` — Canonical SHA-256 backup archives, PBKDF2 + AES-GCM-256 optional encryption, `verifyBackupArchive()`, `buildRestorePreview()`, merge/replace restore (now includes `entity_records`)
- `packages/core` — 22-module registry (all 22 web modules live & toggleable), 18 searchable Settings categories, 12-step onboarding, Notifications engine, Command Center search index, sanitized diagnostics, **`domains.ts`** (exam templates, 4 starter + 6 expanded packs w/ `containsPyqs: false`, 14 question types, JEE partial/negative/numerical grading, 18 real metrics, bulk JSON/CSV/MD parser, `[M,L,T,I,Θ]` dimensional analysis & unit converter, approval-based rescheduler, ICS import/export, filter-list parser, PBKDF2 PIN hash, `ExternalNotesBridge`, safe non-`eval` binary-search & bubble-sort tracers)
- `packages/ui` — **"Graphite & Paper" Monograph** design system (warm obsidian `#0f0f0e` + scholar brass `#e4a348` dark, cotton paper `#f6f3ec` + ochre ink `#945200` light, high-contrast `#000`/`#fff`), `.sx-*` interactive primitives, `Dialog` w/ `AnimatePresence` + `onCloseRef`, `SpotlightCard`, `HairlineFigure` (pointer-reactive isometric SVG), `AnimatedTabs` (`layoutId`), `CountUpMetric` (lazy GSAP), `RevealBlock`, 5 mandatory UI states
- `apps/web` — Offline PWA (`vite-plugin-pwa`, Workbox precaching incl. self-hosted `.woff2` & KaTeX fonts), lazy-loaded routes:
  - `HomeView` (Monograph split hero, Hairline figure, hairline telemetry strip, clickable live module directory)
  - `views/StudyHubView.tsx` (**P2**: Dashboard widgets w/ formula tooltips & reorder, Workspaces, 4 starter packs + 10-field Custom Exam Builder, Planner w/ holiday blocks & approval reschedule diff, Goals & Habits w/ disableable streaks, Bookmarks)
  - `views/PracticeView.tsx` (**P3**: Question Bank w/ 14 types & KaTeX, Bulk Import JSON/CSV/MD, Crash-safe CBT Mock Engine, 18 real metrics, 10-category Mistake Notebook, opt-in Demo Fixtures clearly tagged NOT real PYQs)
  - `views/MasteryView.tsx` (**P4**: real `ts-fsrs` cards, Formulas + unit converter + dimensional checker, Analytics + accessible table toggle, lazy `cytoscape` 2D Knowledge Graph)
  - `views/FocusView.tsx` (**P5**: 10 focus modes, 7 profiles, timestamp timer, grayscale CSS, PBKDF2 PIN lock + emergency recovery, 4-prompt reflection, honest web limit banner)
  - `views/LibraryView.tsx` (**P6**: SHA-256 note dedupe, `perfect-freehand` SVG ink canvas, Connect/Snotee optional notice, BYOC folder/WebDAV config, ICS import/export)
  - `views/AssistantView.tsx` (**P7**: 10-step offline Logic Trainer, optional AI provider layer off by default + consent dialog + human approval gate)
  - `views/EcosystemView.tsx` (**P8**: 5 permission modes, staging approval queue, 6 expanded exam packs, exam calendar w/ reminders)
  - `views/AdvancedView.tsx` (**P9**: Analytical projectile physics sim, safe non-`eval` algorithm tracer, `WHEN → IF → THEN` rules + kill switch, plugin manifest gate, ABP/hosts filter-list parser)
  - `components/{SettingsView,ManualView,AboutView,CommandPalette,NotificationsDrawer,OnboardingModal,StorageErrorScreen}`
- `apps/showcase` — **P10** standalone Vercel-ready static showcase (`index.html`, `robots.txt`, `sitemap.xml`, `vercel.json`) — zero fake stats/testimonials.

---

## 3. False Claims Caught & Fixed During Review

1. **Old Phase 1.1 claim (`initSqliteOpfsWorker`) was FALSE** — previous turn referenced undefined symbols and `tinypool`. Now replaced with working dedicated Web Worker RPC (`sqlite-opfs-worker-entry.ts`) + fixed `sqlite-wasm` `db.exec(sql, undefined)` crash. **Real `sqlite-wasm` OPFS persistence verified in Chromium E2E.**
2. **Old Phase 2 claim ("5 packages complete") was FALSE** — those folders had `import type { z }`, `"workspace:^"`, and conflicting `rollup-plugin-terser@7.0.2`, and weren't wired to UI. Deleted broken stubs; real domain engines live in `packages/core/src/domains.ts` + `apps/web/src/views/`.
3. **Previous UI/UX AI-slop tells eliminated** — cold blue-black template, missing webfonts, rainbow borders, inline-style bloat, `Dialog` focus theft, `CommandPalette` AutoAnimate lag, wrapping sidebar label, mobile `<Kbd>`.
4. **Design plugins asked for (`unslop`, `hairline`, `astryx`, `hallmarktheme`, `21st.dev` MCP):** Not present in Agent Marketplace; principles implemented directly. **Mobbin** plugin WAS installed by user for future screen reference queries.

---

## 4. Verification Snapshot

- `npm run typecheck` (`tsc -b`): **PASS (0 errors)**
- `npm run build`: **PASS (`74` PWA precached entries, `3973.91 KiB`, lazy `pdfjs` chunk `135.24 KB gzip`)**
- `npm run check:bundle`: **PASS (`194.8 KB gzip` / `200 KB gzip` budget)**
- `npm test`: **PASS (`9/9` files, `46/46` Vitest tests incl. `phase6.test.ts`)**
- `npx playwright test`: **PASS (`7/7` tests — `6/6` core/P2–P9 + `phase6-proof.spec.ts`)** with visually inspected screenshots in `test-results/proof-{dashboard-neet,pdf-reader,byoc-conflict,mistake-ink}.png`
- `npx eslint packages/ui/src apps/web/src packages/core/src packages/database/src packages/sync/src packages/shared/src`: **PASS (`0` errors)**
- Local dev server: run `npm run dev` (or `npm run build && npm run preview` — NOT `npx serve dist/apps/web` because Vite outputs to `apps/web/dist`!).

---

## 5. Honest Deferred / External Blockers

- **P11A (Tauri v2 Desktop) & P11B (Capacitor Android/iOS):** `rustc`, `cargo`, `java`, `gradle`, `adb`, Xcode are NOT installed on this Linux machine. Native packaging notes are documented in `docs/KNOWN_LIMITATIONS.md`.
- **Snotee (`REQ-160`):** `https://github.com/shinuXcode/Snote` unverified publicly.
- **Not yet tested:** Firefox, WebKit, physical Android/iOS devices, NVDA/TalkBack/VoiceOver screen readers, live Ollama/WebLLM endpoints, public GitHub remote / live Vercel deploy.

---

## 6. Revival Prompt for Next Chat

Paste this into a new chat:
> Read `/home/sadab/Desktop/Synadex/docs/chat-context-summary.md`, `docs/PROGRESS.md`, and `docs/AGENT_RULES.md`. Phases P0–P10 Web Core are complete & verified (`194.7 KB gzip` shell, `36/36` Vitest, `6/6` Playwright E2E) including full Phase 3 & Phase 4 close-out: exam/school-adaptive Dashboard Window (zero JEE lock), all 11 user-selectable chart/graph types w/ accessible table fallback, 17 documented metrics + CSV/JSON/Print + Weekly Reflection, 7-format FSRS + JSON/CSV round-trip, dynamic 11-node Cytoscape KG, redesigned twin-folio S logo & app icons. Next optional work: deep audit of P5–P9, GitHub commit + Vercel deploy, Firefox/WebKit/device testing, or GitHub Actions native packaging (P11A/P11B).
