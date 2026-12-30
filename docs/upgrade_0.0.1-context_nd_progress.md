# Synadex Upgrade `0.0.1` — Context & Progress Log

> **Last Updated:** 2026-12-30T15:26+05:30  
> **Source of Truth:** `docs/upgrade_0.0.1-demand-promt.md`  
> **Execution Roadmap:** `docs/upgrade_0.0.1-milestone_instruction.md`  
> **Audit Reference:** `docs/M0_AUDIT_AND_ROADMAP.md`  
> **Scope:** Exclusively **Web / PWA** (native desktop/mobile apps and Phase 7 M20–M24 explicitly deferred).

---

## 1. Current Milestone Status

| Milestone | Title | Status | Gate / Verification |
|---|---|---|---|
| **M0** | Repository Audit | **Complete & Verified** | `typecheck` PASS · `lint` PASS · `test` `13/13` (`67/67`) · `build` PASS · `check:bundle` `195.4 / 200 KB gzip` |
| **M1** | Smart Document Import | **Verified (Unit/Build/Scope)** *(E2E blocked by Node `v18.19.1`)* | `test` `14/14` (`74/74`) · `build` `80` PWA entries · `check:bundle` `197.5 / 200 KB gzip` |
| **M2** | Offline OCR Engine | **Verified (Unit/Build/Scope)** *(E2E blocked by Node `v18.19.1`)* | `test` `15/15` (`81/81`) · `build` `81` PWA entries · `check:bundle` `197.7 / 200 KB gzip` |
| **M3** | Document Intelligence | **Verified (Unit/Build/Scope)** *(E2E blocked by Node `v18.19.1`)* | `test` `16/16` (`86/86`) · `build` `84` PWA entries · `check:bundle` `197.8 / 200 KB gzip` |
| **M4** | Intelligent Question Bank | **Verified (Unit/Build/Scope)** *(E2E blocked by Node `v18.19.1`)* | `test` `17/17` (`89/89`) · `build` `86` PWA entries · `check:bundle` `197.9 / 200 KB gzip` |
| **M5** | Hidden Answer & Practice Engine | **Verified (Unit/Build/Scope)** *(Playwright E2E blocked by Node `v18.19.1`)* | `check:bundle` `198.3 / 200 KB gzip` · `practice-m5.test.ts` `4/4` PASS |
| **M6** | Theory & Formula Intelligence *(v1.0 Release Gate + Audit Polish)* | **Verified (Unit/Build/Scope)** *(Playwright E2E blocked by Node `v18.19.1`)* | `typecheck` PASS · `lint` PASS · `test` `19/19` (`97/97`) · `build` PASS (`1m 24s`, `90` PWA entries, `4337.64 KiB`) · `check:bundle` `198.4 / 200 KB gzip` |
| **M7** | Institution Planner Import *(Phase 3)* | **Starting next (user approved)** | First milestone toward **v2.0** (`M7–M10`) |
| **M8–M19** | Subsequent milestones | Not started | Sequential approval gate per milestone |
| **M20–M24** | Phase 7 (Ranking/Leaderboard/Native) | **Deferred (Out of Scope)** | — |

---

## 2. Environment Context (Important for Resuming)

- **Host OS:** Linux
- **Installed Node / npm:** `Node v18.19.1` / `npm 9.2.0` (`package.json` declares `"engines": { "node": ">=20.0.0" }`).
  - Build workaround on Node 18: `NODE_OPTIONS=--experimental-global-webcrypto npm run build`.
  - Hard block for Playwright CLI on Node 18: `Playwright requires Node.js 20 or higher.` (Chromium `1260` is cached; running all 5 new E2E specs works directly on Node 20+.)
- **Other Host Tools:** `python3`, `pdftoppm`, `ollama` (`/usr/local/bin/ollama`). Missing: `tesseract`, `rustc`, `cargo`, `java`, `gradle`, `adb`.
- **Pre-existing dirty file left untouched:** `apps/web/index.html` (whitespace-only diff).
- **Bundle Budget Watch:** Core shell is **`198.3 KB / 200 KB gzip`** (**`1.7 KB` headroom**!). Keep ALL M6+ features strictly lazy-loaded via subpath exports (`@synadex/core/<feature>`) and `React.lazy`.

---

## 3. Milestone Log

### M0 — Repository Audit (Verified)
- Fixed `eslint.config.js`, `tests/setup.ts`, `packages/sync/src/backup.ts`; created `docs/M0_AUDIT_AND_ROADMAP.md`.

### M1 — Smart Document Import (Verified — E2E Pending Node 20+)
- Schema v3 (`0003_documents_and_jobs`), content-addressed `BlobStoreAdapter` (OPFS primary + IDB binary fallback), full-file SHA-256 dedupe, persistent queue + crash recovery, lazy `ClassNotesPanel`, upgraded `PdfReaderPanel`.
- Tests: `tests/unit/documents-m1.test.ts` (7/7 PASS); `tests/e2e/m1-smart-import.spec.ts` written.

### M2 — Offline OCR Engine (Verified — E2E Pending Node 20+)
- Local RGBA preprocessing (`ocr-preprocess.ts`), lazy `@synadex/core/ocr`, embedded PDF text first (`pdfjs-dist`), math detection, honest confidence scoring, strict localhost-only Ollama guard, correction UI (`OcrPanel`).
- Tests: `tests/unit/ocr-m2.test.ts` (7/7 PASS); `tests/e2e/m2-ocr-review.spec.ts` written.

### M3 — Document Intelligence (Verified — E2E Pending Node 20+)
- Lazy `@synadex/core/intelligence`, multi-page question stitching, answer/explanation separation, answer-key matching, theory & standalone formula extraction, source-aware unique IDs, Review Inbox, lazy `DocumentIntelligencePanel`.
- Tests: `tests/unit/intelligence-m3.test.ts` (5/5 PASS); `tests/e2e/m3-document-intelligence.spec.ts` written.

### M4 — Intelligent Question Bank (Verified — E2E Pending Node 20+)
- Lazy `@synadex/core/question-bank`, canonical lecture-order dedupe sync, `Subject → Chapter → Lecture → Question` hierarchy, Equation Input Pad, lazy `AutoQuestionBankPanel` (`3.10 KB gzip` chunk).
- Tests: `tests/unit/question-bank-m4.test.ts` (3/3 PASS); `tests/e2e/m4-auto-question-bank.spec.ts` written.

### M5 — Hidden Answer & Practice Engine (Verified — E2E Pending Node 20+)
- Zero-leakage Practice sanitization, missing-answer safe grading (`0` penalty), answer-box redaction masks (`MaskedSourceCropPanel` `1.77 KB gzip`), attempt history (`question_attempts`), retry workflow, inline CBT math bar.
- Tests: `tests/unit/practice-m5.test.ts` (4/4 PASS); `tests/e2e/m5-hidden-answer-practice.spec.ts` written.

### M6 — Theory & Formula Intelligence (Implemented & Unit/Build Verified — Completes **v1.0** `M0–M6`, E2E Pending Node 20+)
- **Key modules (strictly lazy-loaded; **`+0.0 KB`** delta in core shell gzip):**
  - `packages/core/src/theoryEngine.ts` (lazy subpath `@synadex/core/theory`, exported in `packages/core/package.json`):
    - `buildEnrichedTheoryItems` & `buildTheoryHierarchy` — organizes M3 `extracted_theory` strictly as `Subject → Chapter → Topic → Lecture → Content Type` (zero PDF duplication; source-page linked).
    - `normalizeFormulaFingerprint` — unifies implicit & explicit scalar multiplication (`I α`, `I · α`, `I * α`, `\cdot`, `\times`), preserving operators and numeric `digit*digit` products.
    - `buildChapterFormulaSheets` — generates chapter-wise formula sheets with cross-lecture duplicate merging (preserving full provenance list), algebraic **variant form** flagging (preserving distinct forms like `τ = I α` and `α = τ / I`), explicit inferred-symbol labeling, and honest `null` units/conditions when absent from source.
    - `findRelatedQuestions` — deterministic linker across `same-lecture`, `same-chapter`, and `keyword-overlap` against real M4 `questions`.
    - `saveTheoryItemUserState` / `loadTheoryLibrary` — persists bookmarks, revision status (`unreviewed` / `in-revision` / `revised`), and mastery status (`learning` / `developing` / `mastered`) in `entity_records` (`theory_library_state`).
    - `buildRevisionCardDrafts` / `syncRevisionCardsToFlashcards` — generates idempotent `ts-fsrs` revision cards (`auto-fc:theory:<id>`, `auto-fc:formula:<id>`) into the real `flashcards` collection without overwriting existing user edits or FSRS review history.
  - `apps/web/src/components/TheoryLibraryPanel.tsx` (lazy chunk `26.98 KB raw / 7.92 KB gzip`): wired into both `LibraryView` (`Theory Library` tab) and `MasteryView` (`Auto Theory & Sheets` tab). Includes KPI summary bar, search/subject/type/revision/bookmark filters, `Subject → Chapter → Topic → Lecture → Content Type` explorer, chapter formula sheets with duplicate/variant badges, related-question refs, 1-click `+ FSRS Card` & bulk `Generate Revision Cards (ts-fsrs)`, and an inline hide/reveal **Formula Recall Drill**.
- **Verification Results:**
  - `npm run typecheck`: **PASS** (`0` errors)
  - `npm run lint`: **PASS** (`0` errors, `0` warnings)
  - `npm test`: **PASS** (`19/19` test files, `96/96` tests in `12.83s` — includes 3 new M6 tests in `tests/unit/theory-m6.test.ts` verifying hierarchy/linking, cross-lecture dedupe + variant preservation + null missing fields, and persistent bookmarks + idempotent non-overwriting flashcard sync)
  - `NODE_OPTIONS=--experimental-global-webcrypto npm run build`: **PASS** (`57.24s`, `89` precached PWA entries, `4330.10 KiB`, `TheoryLibraryPanel` `7.92 KB gzip`)
  - `npm run check:bundle`: **PASS** (`664.7 KB raw / 198.3 KB gzip` / `200 KB gzip` budget — **`+0.0 KB`** core shell delta, `1.7 KB` headroom preserved)
  - **NOT Executed (Environment Blocked):** `tests/e2e/m6-theory-library.spec.ts` (Playwright requires Node `>=20`; host is `v18.19.1`).
- **Honest M6 Limitations:**
  - Formula variable lists are extracted symbol tokens explicitly marked `(symbols inferred from expression)`; full variable definitions, units, and conditions are never invented and display `Not specified in source` unless present in the lecture text.
  - Formula Recall Drill uses self-checked hide/reveal; automatic spaced scheduling runs when students sync generated cards into `ts-fsrs` (`Mastery & Graph → FSRS Cards`).
  - Core shell headroom remains **`1.7 KB gzip`**.

### v1.0 (`M0–M6`) Gap Audit & Polish (Verified — `19/19` files, `97/97` tests)
- **M0 (`AboutView.tsx`):** Updated repository metadata from `"Not published yet"` to `https://github.com/shinuXcode/Synadex` and added `pdfjs-dist` (`Apache-2.0`) to third-party notices.
- **M1 (`store.ts` + `packages/database/package.json`):** Exported lazy `@synadex/database/blob-store` subpath; `wipeAllLocalData()` now clears binary PDF/image blobs too (keeping core shell lean).
- **M5 (`practiceEngine.ts` + `PracticeView.tsx`):** Hardened `detectAnswerMaskRegions` to stop at explicit theory section boundaries (`Definition:`, `Theorem:`, `Formula:`, `Note:`, etc.); added lazy **Related Theory** lookup in post-submission CBT Review; ensured auto-extracted Bank previews scrub inline `Ans:`/`Solution:` text.
- **M6 (`theoryEngine.ts` + `TheoryLibraryPanel.tsx`):** Added `findRelatedTheoryForQuestion` (for M5 post-submit review), `formatFormulaSheetMarkdown` (**Export .md** button on each chapter formula sheet), **Mark Revised** inside the Formula Recall Drill, and scrubbed inline `Ans:` leakage from `RelatedQuestionRef.preview`.
- **Verification (`task-584`):** `typecheck` PASS · `lint` PASS · `test` `19/19` (`97/97`) · `build` PASS (`1m 24s`, `90` PWA entries, `4337.64 KiB`) · `check:bundle` `198.4 / 200 KB gzip` (`1.6 KB` headroom).

---

## 4. Next Milestone Preview: M7 — Institution Planner Import *(Phase 3 → v2.0)*
- PDF, CSV, and spreadsheet (`.xlsx`/`.csv`) planner import (PW / coaching / school schedules).
- Automatic lecture schedule, test date, and chapter start/end date extraction.
- Planner version comparison & conflict detection.
- Automatic calendar synchronization into existing `tasks` / planner collections (zero overwriting of manual edits).
- Ship gate: Uploading a PW planner automatically creates academic events.
