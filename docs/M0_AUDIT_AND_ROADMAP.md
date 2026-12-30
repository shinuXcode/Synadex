# Synadex Upgrade `0.0.1` — M0 Repository Audit & Implementation Roadmap

> **Date:** 2026-12-30  
> **Source of Truth:** `docs/upgrade_0.0.1-demand-promt.md`  
> **Execution Plan:** `docs/upgrade_0.0.1-milestone_instruction.md`  
> **Scope:** Exclusively **Web / PWA** (native desktop/mobile apps and Phase 7 M20–M24 explicitly deferred).  
> **Status:** **M0 Complete & Verified** — awaiting approval before starting **M1**.

---

## 1. Host Environment & Tooling Audit

| Check | Measured Result | Notes |
|---|---|---|
| `node -v` | `v18.19.1` | **Mismatch:** `package.json` declares `"engines": { "node": ">=20.0.0" }`, and `README.md` previously claimed `v24.24.0`. On Node `v18.19.1`, `worker_threads` lacks `globalThis.crypto`, so `vite build` requires `NODE_OPTIONS=--experimental-global-webcrypto` until Node 20+ is installed. |
| `npm -v` | `9.2.0` | `package.json` recommends `>=10`. |
| `python3` / `pdftoppm` | Installed | `/usr/bin/python3`, `/usr/bin/pdftoppm` |
| `ollama` | Installed | `/usr/local/bin/ollama` (optional local AI daemon) |
| `tesseract`, `rustc`, `cargo`, `java`, `gradle`, `adb` | Not installed | Native packaging (Tauri/Capacitor) remains out of scope. |
| Uncommitted pre-existing state | `apps/web/index.html` | Whitespace/formatting-only diff existed before M0; left untouched. |

---

## 2. Baseline Verification Results (After M0 Fixes)

### Baseline Failures Found & Fixed in M0
1. **`npm run lint` (`eslint .`) failed with 47 `no-undef` errors** on `apps/showcase/assets/showcase.js` because `eslint.config.js` lacked browser globals for `apps/showcase/assets/**/*.js`. **Fixed** in `eslint.config.js`.
2. **`npm test` failed (`5/67`)** on Node `v18.19.1` because jsdom lacked `crypto.subtle`. **Fixed** by wiring `node:crypto`'s real `webcrypto` in `tests/setup.ts`.
3. **`tests/unit/database-and-backup.test.ts` failed (`1/67`)** after step 2 because `toArrayBuffer()` in `packages/sync/src/backup.ts` created a cross-realm `ArrayBuffer` rejected by Node 18 `subtle.digest`. **Fixed** by passing `Uint8Array` directly via `toBufferSource()` without unnecessary copies.

### Final Green Baseline
| Command | Result | Exact Measurement |
|---|---|---|
| `npm run typecheck` | PASS | `0` errors across all workspace TS project references |
| `npm run lint` | PASS | `0` errors, `0` warnings across entire repo |
| `npm test` | PASS | `13/13` test files, `67/67` tests (`35.21s`) |
| `NODE_OPTIONS=--experimental-global-webcrypto npm run build` | PASS | `2181` modules, `78` precached PWA entries (`4170.41 KiB`), `dist/sw.js` generated |
| `npm run check:bundle` | PASS | Core shell `648.7 KB raw / 195.4 KB gzip` (`4.6 KB` headroom below `200 KB gzip` budget) |

**Not executed in M0:** Playwright E2E suite (no runtime app code changed in M0; scheduled per milestone starting M1), Firefox/WebKit, real mobile hardware, manual screen-reader checks.

---

## 3. Code-Level Audit: Existing Repository vs Upgrade Vision

Legend: **Working** = real persisted implementation · **Manual/Partial** = works manually or partially, lacks automation/depth · **Demo/Risk** = synthetic test helper or fragile assumption · **Missing** = not yet implemented.

| Area | Existing Files Inspected | Audit Classification | Exact Findings |
|---|---|---|---|
| **Single-engine Storage & Migrations** | `packages/database/src/schema.ts`, `types.ts`, `engine-selector.ts`, `sqlite-wasm-adapter.ts`, `dexie-adapter.ts`, `sqlite-opfs-worker-entry.ts` | **Working** (core v2) / **Missing** (upgrade schema & binary blobs) | Single-active-engine lock (`sqlite-wasm` OPFS `opfs-sahpool` worker primary + `dexie` fallback) is solid and preserves no-dual-write invariant. All domain data currently lives in one generic `entity_records(collection, id, workspace_id, data_json)` table — no normalized tables yet for documents, pages, regions, lectures, extraction jobs, review inbox, answers/explanations separation, or content-addressed binary blobs. |
| **DB Unit Tests** | `tests/unit/database-and-backup.test.ts` | **Partial / Gap** | Uses `DexieAdapter` as `fakeSql` instead of testing `SQLiteWasmAdapter.fromRawDb` directly. Add real SQLite adapter contract tests in M1+ when adding migration `0003`. |
| **Document Import & Class Notes** | `apps/web/src/components/PdfReaderPanel.tsx`, `apps/web/src/views/LibraryView.tsx` | **Manual / Partial** (critical gap) | Only supports picking a single PDF and renders pages with lazy `pdfjs-dist`. **Only PDFs `<= 1.5 MB` persist offline** (base64 `dataUrl` inside JSON `entity_records`!). Larger PDFs vanish on reload. **Hash bug:** computes SHA-256 over only the first 64 KB + byte length (risk of false duplicate collision). No drag-and-drop multi-file import, no image/CSV/TXT/MD/ICS unified import, no persistent processing queue. |
| **Background Job Queue** | `packages/core/src/jobQueue.ts` | **Partial** (in-memory only) | `LocalJobQueue` stores jobs in RAM (`this.items = []`) — lost on reload/crash. No persistence, no pause/resume, no page-level checkpoints. Must be persisted in DB for M1+. |
| **OCR & Handwriting Recognition** | — | **Missing** | Zero embedded batch PDF text extraction pipeline, zero image preprocessing (deskew/contrast/segmentation), zero OCR/math/handwriting engine, zero confidence scoring or correction UI. |
| **Document Intelligence** | — | **Missing** | Zero automatic detection of questions, options, answers, explanations, theory, formulas, numbering, chapter/lecture metadata, or multi-page continuity. Zero source-page bounding-box linking. |
| **Question Bank & Practice / CBT** | `packages/core/src/domains.ts`, `apps/web/src/views/PracticeView.tsx` | **Working** (manual) / **Missing** (auto & answer-hiding) | 14 question types, grading (incl. JEE Adv partial/negative), bulk JSON/CSV/MD import via Web Worker, CBT crash recovery, 18 real post-test metrics, 10-category mistake notebook work manually. **Gaps:** no `Chapter → Lecture → Question` source hierarchy, no missing-answer states (`teacher` vs `key` vs `generated` vs `unverified` vs `unavailable`), no answer/explanation image region masking, no equation editor, no decimal/fraction/multi-part/paragraph types. |
| **Theory & Formula Libraries** | `packages/core/src/analytics.ts`, `apps/web/src/views/MasteryView.tsx` | **Working** (manual formulas) / **Missing** (theory & auto extraction) | Formula catalog (10 starter + 16 expanded CC0-1.0) with KaTeX, unit converter, and dimensional checker works. **Gaps:** no Theory Library, no automatic formula extraction/dedupe from PDFs, no source-page references or auto-generated revision cards. |
| **Institution Planner & Auto Planning** | `packages/core/src/phase25.ts`, `domains.ts`, `apps/web/src/views/StudyHubView.tsx` | **Working** (manual) / **Missing** (import & autonomous) | Manual CRUD tasks, Daily/Weekly/Monthly views, persisted holidays/fixed blocks, `generateTimetableSlots()`, and approval-based `proposeReschedule()` with undo work. **Gaps:** no PDF/CSV/spreadsheet planner import, no planner version diffing/conflict detection, no Daily Mission home screen, no multi-exam adaptive autonomous replanning with plain-language explanations. |
| **Revision, Mistakes & Knowledge Graph** | `apps/web/src/views/MasteryView.tsx`, `packages/core/src/analytics.ts` | **Working** (manual) / **Partial** (not closed-loop) | `ts-fsrs` flashcards, 10-category mistake notebook, and exam-adaptive Cytoscape 2D KG (+ lazy 3D KG) work. **Gaps:** flashcards are manually entered; KG is read-only/visual and does not yet drive adaptive practice, revision priorities, or planner scheduling. |
| **Local AI & Correction Memory** | `packages/core/src/phase7.ts`, `apps/web/src/views/AssistantView.tsx` | **Working** (optional prompt lab) / **Missing** (background pipelines) | Consent-gated Ollama / OpenAI-compatible (RAM-only key) / WebGPU probe + offline structured drafts + 10-step Logic Trainer work. `@mlc-ai/web-llm` weights are intentionally unbundled. No background classification/solution verification pipeline or correction memory yet. |
| **Backup, Sync & Connect** | `packages/sync/src/backup.ts`, `packages/core/src/phase6.ts`, `apps/web/src/views/LibraryView.tsx` | **Working** / **Demo button noted** | SHA-256 verified + optional PBKDF2/AES-GCM-256 backup/restore works. Connect keeps `UNVERIFIED_SNOTEE_BRIDGE` safely unimplemented. Note: `LibraryView.tsx` contains a `simulateConflictTest` ("Test Conflict Detector") button that inserts a synthetic demo conflict record — keep clearly labeled as diagnostic or move under Advanced/Settings later. Backups will need blob-store inclusion starting M1. |
| **Navigation & UI/UX** | `apps/web/src/App.tsx`, `apps/web/src/components/HomeView.tsx`, `AboutView.tsx` | **Working** (needs consolidation in M19) | Graphite & Paper design system, self-hosted fonts, Dark/Light/High-Contrast themes, and 12 routes work. Home currently surfaces all 22 modules rather than a student-focused Daily Mission. **Metadata mismatch:** `AboutView.tsx` displays `0.1.0` and "GitHub Repository: Not published yet" while `README.md` reports `0.2.0-rc` and `shinuXcode/Synadex`. |
| **Showcase Site** | `apps/showcase/` | **Working** (static) | 18 generated HTML pages; lint config fixed in M0. Out of upgrade scope for M1–M19. |

---

## 4. Architecture Baseline for Upgrade `0.0.1`

1. **Preserve Modular Monolith & Workspaces:** Reuse `@synadex/shared`, `@synadex/database`, `@synadex/sync`, `@synadex/core`, `@synadex/ui`, and `@synadex/web`. Do not create unnecessary extra packages or rewrite working views.
2. **Preserve Single-Active-Engine & No-Dual-Write Invariant:** Every origin stays locked to either `sqlite-wasm` (OPFS `opfs-sahpool` worker) or `dexie` (IndexedDB). Binary document blobs (PDFs, page images) use a matching single-path blob adapter (OPFS directory on `sqlite-wasm` / Chromium OPFS, IndexedDB object store fallback) referenced by full-file SHA-256 content hash — never duplicating blobs inside JSON rows.
3. **Preserve `< 200 KB gzip` Core Shell Budget:** Current core shell is `195.4 KB gzip` (`4.6 KB` headroom). All new engines (PDF parsing, OCR/handwriting, layout analysis, local AI, planner importers) MUST be lazy-loaded via dynamic `import()` and/or dedicated Web Workers so zero bytes enter the initial shell bundle.
4. **Forward-Only, Data-Preserving Schema Migrations:** Existing `0001_initial_core` and `0002_domain_collections` (`entity_records`) remain untouched. New tables arrive incrementally via numbered migrations (`0003+`) with tests verifying upgrades from existing v2 databases preserve 100% of prior records.
5. **No Fake Implementations:** No hardcoded extraction outputs, no fake teacher answers, no invented Snotee APIs, no fabricated analytics or ranks, no silent cloud calls.

---

## 5. Sequential Milestone Roadmap

| Phase | Milestone | Scope & Ship Gate | Core Dependencies / Risks |
|---|---|---|---|
| **1. Foundation & Doc Intelligence** | **M0** *(Done)* | Repository audit, baseline green checks, architecture & roadmap | Node `>=20` recommended; `v18.19.1` workaround documented |
| | **M1** | Smart Document Import: PDF/image/CSV unified drag-and-drop import, content-addressed original blob storage (full-file SHA-256), duplicate detection, persistent processing queue w/ progress & offline reload, Class Notes viewer | **High-value foundation:** replaces 1.5 MB base64 hack; tests must prove >2 MB PDF survives offline restart |
| | **M2** | Offline OCR Engine: embedded PDF text extraction first, image preprocessing, OCR/handwriting/math pipeline, page segmentation, confidence scoring, correction UI, optional local model setup | **Risk:** browser handwriting OCR accuracy varies heavily; keep raw image regions & honest confidence scores |
| | **M3** | Document Intelligence: auto question/theory/answer/explanation detection, numbering, chapter/lecture detection, multi-page stitching, source-page & bbox linking | **Highest complexity milestone** — build synthetic + realistic fixture suite before shipping |
| **2. Automatic Study Material** *(v1.0)* | **M4** | Intelligent Question Bank: auto bank creation, `Chapter → Lecture → Question` hierarchy, MCQ/MSQ/integer/numerical/equation/subjective types, dedupe | Depends on M3 structured items |
| | **M5** | Hidden Answer & Practice Engine: hide answers/explanations/regions before submit, auto-checking, marks/negative marking, attempt history, retry, missing-answer handling | Zero leakage across OCR text, previews, crops, ARIA labels |
| | **M6** | Theory & Formula Intelligence: auto theory library, formula extraction/dedupe, chapter formula sheets, related-question linking, source refs, auto revision cards | Completes single-PDF → Notes + Q-Bank + Theory flow |
| **3. Autonomous Planning** *(v2.0)* | **M7** | Institution Planner Import: PDF/CSV/spreadsheet import, lecture/test/chapter date extraction, version diffing, conflict detection, calendar sync | Must preserve completed work & avoid duplicates |
| | **M8** | Automatic Study Planner: daily/weekly/monthly plans, multi-exam goals, available hours, syllabus targets, priority scheduling, linked actionable tasks | Reuses existing `phase25.ts` + `StudyHubView` |
| | **M9** | Adaptive Backlog Engine: missed task detection, smart rescheduling, deadline awareness, workload balancing, undo/override, plain-language explanations | Must explain *why* schedules shifted |
| | **M10** | Intelligent Revision Engine: FSRS auto scheduling for questions/theory/formulas/mistakes, exam-aware revision, retention tracking | Wires `ts-fsrs` automatically to M5/M6 outputs |
| **4. Study Intelligence** | **M11** | Performance Intelligence: accuracy, time/Q, chapter mastery, mistake patterns, difficulty analysis, weak-topic detection | Computed strictly from real attempt records |
| | **M12** | Adaptive Practice: personalized selection, difficulty tuning, prereq-based & mistake-based practice, mixed tests, auto mocks, active KG | Connects Cytoscape KG to selection logic |
| | **M13** | Examination Readiness: multi-exam readiness (JEE Main/Adv, Boards, custom), coverage, revision health, mock performance, explainable reasoning | Zero fabricated rank/percentile claims |
| **5. Local AI** | **M14** | Local AI Runtime: optional 1B–3B offline models, download/import, CPU fallback, memory limits, structured output validation | Optional only; app stays usable without AI |
| | **M15** | Intelligent Solution Engine: missing-answer detection, local generation, deterministic math verification, teacher vs AI separation, confidence/status | Never overwrite teacher answers |
| | **M16** | Continuous Intelligence: correction memory, classification improvements, cross-lecture linking, personalized recommendations | Never claim retraining unless real training exists |
| **6. Optimization & Release** | **M17** | Storage Optimization: dedupe, reference-based crops, compression, cache cleanup, storage dashboard, model storage mgmt | Benchmark with hundreds of lecture PDFs |
| | **M18** | Reliability & Offline: crash recovery, migration tests, backup/restore incl. blobs, offline reload, large docs, low-end perf, a11y | Full E2E reliability matrix |
| | **M19** | UI/UX Consolidation: Today's Mission home, unified upload, Review Inbox, simplified 10-item nav, responsive PWA polish | Consolidates existing 22-module navigation |
| **7. Deferred** | **M20–M24** | Optional online ranking, leaderboard, institution integration, anonymous community stats, native apps | **Explicitly out of scope — do not implement now** |

---

## 6. Known M0 Limitations & Open Items

- **Node version mismatch:** Host runs `v18.19.1`; `package.json` declares `>=20.0.0`. Upgrading to Node 20 LTS removes the need for `NODE_OPTIONS=--experimental-global-webcrypto` during `npm run build`.
- **Bundle headroom:** Core shell is currently `195.4 KB / 200 KB gzip` (`4.6 KB` remaining). Every upcoming milestone must audit `npm run check:bundle` and lazy-load all new modules.
- **Metadata drift to reconcile in M19/docs pass:** `AboutView.tsx` (`0.1.0`, "GitHub Repository: Not published yet") vs `README.md` (`0.2.0-rc`, `shinuXcode/Synadex`) vs `package.json` (`0.1.0`).
- **jsdom canvas warning:** Pre-existing `HTMLCanvasElement.prototype.getContext` notice in `tests/unit/core.test.ts` (non-blocking, all assertions pass).
