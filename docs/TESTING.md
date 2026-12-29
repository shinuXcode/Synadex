# Synadex — Testing & Quality Assurance Strategy

> **Status:** Web Core P0–P10 Automated Suite Passing (`59/59` Vitest across `12` files + Light Mode `axe-core` Playwright E2E + `194.5 KB gzip` core shell + visual PNG proofs). See Section 6 below for latest recorded run.
> **Authoritative Sources:** `docs/SYNADEX_MASTER.md` (§30, §33, §38, §41) · `docs/AGENT_RULES.md` (§11, §14)

---

## 1. Test Pyramid & Toolchain

| Layer | Tooling | Scope | Target Phase |
|---|---|---|---|
| **Unit Tests** | `vitest` | Pure TS logic: exam grading (all 14 Q types, JEE Main/Adv rules), FSRS scheduling, planner constraints, metric formulas, Zod schemas, crypto round-trip, conflict resolver, filter parsers, dimensional analysis | P1+ |
| **Database & Migration Tests** | `vitest` + SQLite in-memory / fake-indexeddb | Schema creation, CRUD, indexes, FTS, soft deletes, forward migrations from every prior version, backup/restore corruption handling | P1+ |
| **Component & A11y Tests** | `@testing-library/react` + `vitest-axe` / `axe-core` | Interactive widgets, keyboard nav, focus traps, ARIA, all 5 UI states (loading/empty/error/offline/success) | P1+ |
| **E2E, Offline & Responsive** | `@playwright/test` | Full user journeys, offline mode (`context.setOffline(true)`), crash recovery (`page.reload()`), multi-viewport screenshots & layout checks | P1+ |
| **Performance & Bundle** | Vite bundle visualizer + Lighthouse CI + custom `scripts/bench/` | Initial JS budget, startup time, 10k-question scroll/search latency, PDF render time | P1 / P11 |
| **Native Device Manual/Auto** | Android Studio emulator + real low-end Android / Linux / Windows / macOS | Focus Shield permissions, UsageStats, native SQLite durability, Stylus pressure, BYOC background sync | P5 / P6 / P11 |

---

## 2. Mandatory Test Categories (`SYNADEX_MASTER.md` §38)

### 2.1 Functional Verification
Every completed feature must verify: buttons, forms & validation, navigation routes, settings persistence, DB CRUD, integrations (mocked contract + real where available), import/export, timers, charts (real data + zero state), notifications, and sync operations.

### 2.2 Offline Verification
- App boots cleanly with zero network connectivity.
- Study sessions, planner edits, question practice, mock tests, flashcards, and notes work fully offline.
- Data persists intact across hard refresh and app restart.
- Edits queue cleanly while offline and synchronize upon reconnection.
- Divergent edits trigger explicit conflict resolution (zero silent overwrite).

### 2.3 Reliability & Failure-Mode Testing
- Simulated crash / abrupt tab close during active CBT mock test (autosave recovery).
- Low-storage / quota-exceeded graceful degradation.
- Interrupted sync & retry backoff recovery.
- Interrupted bulk question import (atomic rollback / resume).
- Corrupted, tampered, or wrong-version backup import (rejected safely with clear error).
- Large datasets: 10,000+ questions, 500+ page PDF.
- Slow/flaky network timeouts.
- Expired OAuth / invalid WebDAV credentials.
- Denied OS permissions (notifications, UsageStats, FS Access).
- Database migration upgrade + automatic pre-migration backup snapshot.

### 2.4 Device & Viewport Matrix
- Small/budget Android (`360×640`, `2–3 GB RAM` throttling)
- Android tablet (`768×1024` / `1024×768`, portrait & landscape)
- Stylus device (pointer pressure / left-handed mode)
- Older laptop (`1280×720`, 4× CPU slowdown in DevTools/Playwright)
- Desktop (`1440×900`) & Ultrawide (`2560×1080`)
- Browsers: Chromium, Firefox, WebKit (Playwright)

### 2.5 Accessibility Verification (WCAG 2.2 AA)
- Zero critical/serious `axe-core` violations on every core route.
- Full keyboard-only walkthrough including `Ctrl+K`, CBT exam, dashboard widget reordering, and modals.
- High-contrast theme + `150%` text scaling + `prefers-reduced-motion` checks.
- Manual screen-reader smoke test (TalkBack/NVDA/Orca where available; report any untested screen reader honestly).

---

## 3. The 14 Required End-to-End User Journeys (§38)

| # | Journey | First Runnable Phase |
|---|---|---|
| E2E-01 | New user launches Synadex and completes/skips onboarding | P1 |
| E2E-02 | User selects JEE Advanced template (and verifies non-hardcoded alternate exam e.g. NEET/CBSE) | P2 |
| E2E-03 | User creates a study plan and approves a proposed reschedule | P2 |
| E2E-04 | User bulk-imports questions with validation & preview | P3 |
| E2E-05 | User attempts a CBT mock test, triggers reload/crash recovery, submits & reviews 18 post-test metrics | P3 |
| E2E-06 | User reviews auto-captured mistakes, reclassifies error type, retries & resolves | P3 |
| E2E-07 | User creates flashcards and completes an FSRS revision queue session | P4 |
| E2E-08 | User starts Focus Shield session, completes Pomodoro, logs optional reflection | P5 |
| E2E-09 | User connects Snotee via Synadex Connect (or uses built-in fallback if absent) | P6 |
| E2E-10 | User connects a BYOC storage provider (e.g. local folder / mock WebDAV) | P6 |
| E2E-11 | User studies completely offline and restarts the app with zero data loss | P1–P6 |
| E2E-12 | User reconnects and synchronizes queued edits (incl. explicit conflict resolution) | P6 |
| E2E-13 | User exports a complete verified backup archive (optional encryption) | P1 |
| E2E-14 | User restores the backup cleanly into a fresh instance / second profile | P1 |

---

## 4. Performance Benchmark Metrics (§30)

Measured targets will be calibrated on actual target hardware in Phase 1 & Phase 11 (initial web CI guardrails below):

| Metric | Initial CI Guardrail (Web) | Calibration Note |
|---|---|---|
| Core shell initial JS (gzip) | `< 200 KB` | Enforced via build check (P1) |
| Cold startup (fast 3G / desktop) | Measure & record baseline | Set final target after P1 bench |
| Warm startup (cached PWA) | `< 1.0s` goal on mid laptop | Calibrate on real low-end Android |
| Idle / Peak RAM | Measure & record baseline | Compare low-resource mode vs normal |
| CPU usage (idle / timer tick) | Near 0% idle | Verify no runaway `requestAnimationFrame` |
| Battery consumption | Android test (P5/P11) | Report if hardware unavailable |
| DB query latency (indexed 10k Qs) | `< 50 ms` p95 | Calibrate on SQLite WASM & IDB fallback |
| Global search latency | `< 150 ms` debounced | Verify across 10k+ items |
| PDF rendering speed | First page `< 1.5s` goal | Large 500p PDF test (P6) |
| Sync throughput | Measure delta sync | Mock WebDAV latency simulation (P6) |
| Install size (PWA / Desktop / Android) | Track every release | Keep lean; no bloat |

---

## 5. Honest Reporting Rule

Every phase completion report MUST list:
1. Exact commands executed.
2. Actual pass/fail/skip counts.
3. Tests that **could not be executed** (e.g., no physical Android phone, no macOS runner, missing SDK) — never pretend untested platforms passed.

---

## 6. Latest Recorded Test Run — Web Core P0–P10 (2026-12-29)

| Suite | Command | Result | Notes |
|---|---|---|---|
| TypeScript strict build | `npm run typecheck` | PASS | `0` errors across all workspace TS project refs |
| ESLint | `npx eslint <modified P7/P8/P9 files>` | PASS | `0` errors, `0` warnings |
| Unit & Component | `npm test` | PASS | `12/12` test files, `60/60` tests — incl. `phase9.test.ts` (4: added `PACK_TYPES`, `PLUGIN_TYPES`, dynamic flowcharts, starter rule perms, `validatePluginManifest`), `phase7.test.ts` (7), `crawler.test.ts` (5), `phase8.test.ts` (2), `phase6.test.ts` (3), `phase4.test.ts` (4), `phase25.test.ts` (3), `domains.test.ts` (8) |
| Production Build + PWA | `npm run build` | PASS | `76` precached SW entries (`4090.15 KiB`) incl. lazy `AdvancedView` (`16.68 KB gzip`), `KnowledgeGraph3DPanel` (`1.94 KB gzip`), `packs` (`5.50 KB gzip`), `pdfjs` (`135.24 KB gzip`) |
| Core Shell Bundle Gate | `npm run check:bundle` | PASS | `194.5 KB gzip` / `200 KB gzip` budget (`5.5 KB` headroom) |
| Playwright E2E + `axe-core` | `all-phases`, `phase7-light-proof`, `phase8-full-audit`, `phase8-proof`, `phase9-proof` | PASS | Chromium Light Mode, `0` critical/serious `axe-core` violations, `0` `pageerror`s, visually inspected PNG proofs in `test-results/proof-*.png` |
| Playwright E2E (P9 Audit Proof) | `npx playwright test tests/e2e/phase9-proof.spec.ts --workers=1` | PASS | `1/1` passed (`40.3s`): Tier 1 3D KG opt-in + keyboard orbit, Chemistry all 8 VSEPR incl. `SF₆`, Biology decoupled `r`, Math `Probe x`, Challenges `Mark Solved`, Automation Add/Edit/Revoke/Dry-Run/Clear-Log/Confirm-Delete, `.synadex-pack` HMAC verify, §36 Plugin register; `0` `axe-core` critical/serious AA violations |
| Playwright E2E (Final Completion + Admin Center) | `npx playwright test tests/e2e/final-completion.spec.ts --workers=1` | PASS | `1/1` passed (`9.3s`): Admin PBKDF2 PIN setup + Push Update + Updates & Alerts feed + `axe-core` AA (`0` critical/serious), Settings → Privacy `Hold to Wipe`, Practice Web Worker bulk import (`Valid: 1`), Multi-Section CBT tabs; inspected PNGs `proof-admin-push.png`, `proof-admin-feed.png`, `proof-cbt-sections.png` |
| Playwright E2E (P10 Showcase) | `npx playwright test tests/e2e/phase10-showcase.spec.ts --workers=1` | PASS | `2/2` passed: 18 HTML pages, WebP screenshots, Golden Ratio `1.618`, flat hero reveal, debounced search (`snotee`), `0` broken links, `0` `axe-core` AA violations, `0` 360px overflow |
| Web Asset Baseline | `npm run bench:web` | PASS | Phase 1 baseline saved in `docs/bench-phase1.json` |
| Playwright E2E (Chromium) | `npx playwright test` | PASS | `7/7` passed (`6/6` core/P2–P9 in `task-1225` + `1/1` `phase6-proof.spec.ts` in `task-1234`): live `pdfjs-dist` PDF render/search/reload progress, BYOC `Keep Both` conflict resolution, 8-step Connect, Freehand Ink → Mistake attachment, 4 verified PNG proofs in `test-results/proof-*.png` |

**Could not be executed in this environment / deferred:** Firefox, WebKit, physical Android/iOS devices, real screen readers (NVDA/TalkBack/VoiceOver), live Ollama/WebLLM endpoints, and native Tauri/Capacitor builds (deferred to P11A/P11B — toolchains absent on host; see `docs/KNOWN_LIMITATIONS.md`).
