# Synadex — Project Progress & Resumable Status Log (v1.0-rc Web Core)

> **Last Updated:** 2026-12-30T15:26+05:30
> **GitHub Remote:** `https://github.com/shinuXcode/Synadex` (Private · HEAD `2a87374`)
> **Active Upgrade Track (`docs/upgrade_0.0.1-context_nd_progress.md`):** **v1.0 (`M0–M6`) Verified & Audited** (`19/19` Vitest **`97/97`**, `90` PWA entries `4337.64 KiB`, `198.4 / 200 KB gzip`, incl. M0 About/repo sync, M1 binary blob wipe, M5 mask boundary + Related Theory post-submit review, M6 Formula Sheet `.md` export + Recall Mark Revised; **Playwright E2E specs `m1`–`m6` written, blocked by host Node `v18.19.1` requiring Node `>=20`**). **Syncing v1.0 to GitHub, then starting M7 — Institution Planner Import (Phase 3 → v2.0).**
> **Prior Web Core Status:** P0–P10 + P11C Release Docs + Admin Notification Center + `docs/ig.odt` Upgrades present (`P11A/P11B` native packaging deferred / out of scope).

---

## 1. Phase Status Overview (Honest, Verified)

| Phase | Name | Delivery Target | Status | Verification Evidence |
|---|---|---|---|---|
| P0 | Research & Architecture | Docs | Complete | 9 authoritative `docs/*.md` + `OPEN_SOURCE_NOTICES.md` |
| P1 | Web Core Foundation & Monograph UI | Web/PWA | **Complete & Tested** | `Graphite & Paper` design system, self-hosted fonts, `motion` + `gsap` + `lenis` + `auto-animate`, `axe-core` AA pass |
| P1.1 | SQLite WASM OPFS Web Worker Fix | Web/PWA | **Complete & Tested** | **Real `sqlite-wasm` (`opfs-sahpool`) locked & persisting across reload in Chromium E2E** (fixed old false claim & `exec(..., undefined)` bug) |
| P2 | Study Hub (Workspaces, Exams, Planner, Goals, Dashboard) | Web/PWA | **Complete & Tested** | `StudyHubView.tsx` + `phase25.ts`: exam/school-adaptive dashboard w/ countdown, pin/resize/presets/hide-advanced/time-range, Create+Edit 10-field exam builder, Daily/Weekly/Monthly planner + filters + persisted holidays/fixed blocks + timetable generator + Undo Reschedule, 11 goal types + habit recovery + persisted streak toggle, `?` manual links + removable `[SAMPLE]` workspace |
| P3 | Practice & CBT (Question Bank, Mocks, Mistakes) | Web/PWA | **Complete & Tested** | `PracticeView.tsx`, 14 types, `katex`, JSON/CSV/MD bulk import, crash-safe CBT, JEE partial/negative grading, 18 real metrics (0 fake percentiles), 10-category mistake notebook |
| P4 | Mastery & Graph (FSRS, Formulas, Analytics, 2D KG) | Web/PWA | **Complete & Tested** | `MasteryView.tsx` + `StudyHubView.tsx` + `AnalyticsCharts.tsx` + `packages/core/src/analytics.ts`: exam/school-adaptive (0 JEE lock), all 11 selectable chart types + table fallback, 17 metrics + CSV/JSON/Print + Weekly Reflection, 7-format FSRS + JSON/CSV round-trip + forgotten alerts, dynamic 11-node Cytoscape KG |
| P5 | Focus Shield (Web Core) | Web/PWA | **Complete & Tested** | `FocusView.tsx` + `phase25.ts`: 10 modes, custom duration, subject link, persisted active timer + auto-complete notification, 7 default + custom CRUD profiles, **persistent PBKDF2 lock** w/ disable delay/allowlist/emergency recovery, 4-prompt Reflection Journal, all 8 local focus metrics + non-shaming recommendations |
| P6 | Library, Offline PDF, Ink, Connect, BYOC & ICS | Web/PWA | **Complete & Tested** | `LibraryView.tsx` + `PdfReaderPanel.tsx` + `phase6.ts`: lazy `pdfjs-dist` offline reader w/ search & reload progress, 12 content types, Books tab, SVG ink export & Mistake ink attachment (`REQ-102`), 8-step Connect + 9 controls (Snotee `REQ-160` still unverified), 7-provider BYOC + SHA-256 conflict resolver (`Keep Local/Remote/Both`), `.ics` file open + `RRULE` round-trip |
| P7 | Optional AI & Logic-Building Mode | Web/PWA | **Complete & Tested** | `AssistantView.tsx` + `phase7.ts` + `AIGeneratedBadge.tsx`: exact 10-step §18 gated Logic Trainer (persisted draft, 8 domains, Step 6 attempt gate, domain hints, Alt+←/→ nav, Library/Review export), all 16 multilingual (`en`/`hi`/`hi-Latn`) capabilities, 4 providers (Offline, Ollama, OpenAI-compatible w/ RAM-only key, WebGPU probe + license-gated `@mlc-ai/web-llm` adapter), multi-card Human Review Gate; `phase7.test.ts` + `phase7-proof.spec.ts` + 2 inspected PNGs |
| P8 | Discovery, Auto Crawler, Expanded Packs & Exam Calendar | Web/PWA | **Complete & Tested** | `EcosystemView.tsx` + `crawler.ts` + lazy `@synadex/core/packs` (`5.5 KB gzip`): 5 modes + all 7 controls (data/storage caps, download toggle), `Cancel Crawl`, 24-entry official directory, short batch-2 skip, `Show 20 More`, 21 exam packs + 16 formula packs, strict `http(s)` URL guards, Calendar Edit/countdown/`.ics`, live `Resource Updates` widget; `phase8-full-audit.spec.ts` + `axe-core` AA |
| P9 | Advanced Lab (Sims, Coding, Auto, Packs, Plugins, 3D KG) | Web/PWA | **Complete & Audited** | `AdvancedView.tsx` + lazy `@synadex/core/phase9` + lazy `KnowledgeGraph3DPanel.tsx` (`1.94 KB gzip`): 9 analytical sims (decoupled bio `r`, math `Probe x`, all 8 VSEPR, `role="img"` SVGs), GPU-gated 3D KG w/ keyboard orbit, 10 coding tools w/ dynamic flowcharts & persisted checklist/challenges, 9 starter + custom rules w/ Edit/Toggle/Grant/Revoke/Confirm-Delete/Clear-Log, real DB-backed `.synadex-pack` w/ 9 `PACK_TYPES` + file upload + confirm import, full §36 plugin registry; `phase9.test.ts` (4/4) + `phase9-proof.spec.ts` PASS |
| P10 | Public Showcase Website (Vercel) | Static Web | **Complete & Verified Locally** | `scripts/generate-showcase.mjs` → 18 HTML pages + `sitemap.xml` + `robots.txt` + `og-card.svg` + 11 interactive elements + 3 real Light Mode PNGs in `apps/showcase/`; `tests/e2e/phase10-showcase.spec.ts` PASS (0 broken links, 0 console errors, 0 `axe-core` critical/serious AA violations, 0 360px overflow; `example.invalid` placeholder & live Vercel deploy pending) |
| P11A | Native Desktop Packaging (Tauri v2) | Win/Mac/Linux | **Deferred — No Toolchain** | `rustc`/`cargo` not installed on this host (see `docs/KNOWN_LIMITATIONS.md`) |
| P11B | Native Mobile Packaging (Capacitor + Kotlin/Swift) | Android/iOS | **Deferred — No Toolchain** | `java`/`gradle`/`adb`/Xcode not installed on this host (see `docs/KNOWN_LIMITATIONS.md`) |
| P11C | Final QA, Docs & Release Audit | Web Core | **Complete (Web Verified)** | All 7 release docs (`INSTALLATION`, `DEVELOPMENT`, `API_DOCS`, `DATABASE_SCHEMA`, `MIGRATION_GUIDE`, `RELEASE_CHECKLIST`, `KNOWN_LIMITATIONS`), `67/67` Vitest (`13/13` files), `78` PWA entries, `195.7 KB / 200 KB gzip`, Light Mode `axe-core` E2E proofs (`final-completion`, `phase9-proof`, `phase10-showcase`); real-hardware/Firefox/WebKit/SR audits deferred |

---

## 2. Key Bugs Caught & Fixed (Audit of Previous False Claims)

1. **False Claim Fixed — Phase 1.1 SQLite OPFS Worker:** Previous session left `initSqliteOpfsWorker is not defined`, broken `tinypool` browser import, and nonexistent `openDb` import. Rebuilt from scratch as a real dedicated Web Worker RPC (`packages/database/src/sqlite-opfs-worker-entry.ts` + `SQLiteWasmAdapter.openOpfs()`). Also caught and fixed `@sqlite.org/sqlite-wasm`'s `db.exec(sql, undefined)` crash (`Cannot read properties of undefined (reading 'returnValue')`). **Verified live in Chromium:** `localStorage.getItem('synadex.storage.active_engine') === 'sqlite-wasm'` and data persists across full reload + backup/wipe/restore!
2. **False Claim Fixed — Phase 2 Unwired Skeleton Packages:** Previous session created 5 non-compiling skeleton folders (`exam-engine`, `exam-builder`, `workspace`, `planner`, `dashboard`) with `import type { z }`, pnpm `"workspace:^"`, and conflicting `rollup-plugin-terser@7.0.2`. Removed broken skeletons, consolidated clean strict TypeScript + Zod domain engines into `packages/core/src/domains.ts`, added indexed `entity_records` schema v2 across both SQLite WASM & Dexie (with full backup/restore/migration parity), and wired real UI in `apps/web/src/views/`.
3. **Modal Focus Bug Fixed:** `Dialog` inline `onClose` prop identity stole focus from `CommandPalette`'s `<input>` on every keystroke; stabilized via `onCloseRef`.
4. **Command Palette Lag Fixed:** Removed AutoAnimate fade lag from keyboard listbox and guarded `Enter` against stale indices.
5. **UI/UX Monograph Overhaul:** Rebuilt theme as **Graphite & Paper** (`Newsreader`, `Instrument Sans`, `JetBrains Mono` self-hosted offline `.woff2`), Hairline isometric SVG figure, `SpotlightCard`, shared-element `motion.div` tabs/nav, lazy `gsap` + `lenis`, and `@formkit/auto-animate`.

---

## 3. Verified Commands & Results

| Command | Result |
|---|---|
| `npm run typecheck` | PASS (`0` errors across all workspaces) |
| `npm run build` | PASS (`74` PWA precached entries, `3973.91 KiB`, lazy `pdfjs` chunk `135.24 KB gzip` — 0 bytes in core shell) |
| `npm run check:bundle` | PASS (`194.8 KB gzip` / `200 KB gzip` budget) |
| `npm test` | PASS (`9/9` files, `46/46` Vitest tests incl. `phase6.test.ts`) |
| `npx playwright test` | PASS (`7/7` tests across `all-phases.spec.ts` + Phase 1 suite + `phase6-proof.spec.ts` — live screenshots verified in `test-results/proof-*.png`) |
| `npx eslint packages/ui/src apps/web/src packages/core/src packages/database/src packages/sync/src packages/shared/src` | PASS (`0` errors) |

---

## 4. Honest Remaining Limitations & Deferred Work

- **Native toolchains absent:** `rustc`, `cargo`, `java`, `gradle`, `adb`, Xcode are NOT installed; zero fake APK/EXE/DMG binaries claimed.
- **Snotee (`REQ-160`):** `https://github.com/shinuXcode/Snote` unverified publicly; adapter stays safely behind `ExternalNotesBridge` with zero invented Snotee APIs.
- **Untested environments:** Firefox, WebKit, physical Android/iOS hardware, manual screen-reader checks (NVDA/TalkBack/VoiceOver), and real Ollama/WebLLM live inference.
- **Showcase site (`apps/showcase`):** All 18 pages & 11 interactive elements verified locally (`phase10-showcase.spec.ts`); `sitemap.xml`/canonical URLs use placeholder origin `example.invalid` until custom domain is chosen; live Vercel deployment & Lighthouse CI score pending.
- **GitHub remote:** Local git repo only; no remote URL published yet.
- **jsdom canvas warning in Vitest:** Pre-existing `HTMLCanvasElement.prototype.getContext` jsdom notice in `core.test.ts` (all assertions pass).
