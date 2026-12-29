# Synadex — Offline User Manual (Blueprint v0.1)

> **Status:** Version 0.3 — **Web Core P1–P9 features are live in `apps/web`** (lazy-loaded views in `apps/web/src/views/`). The in-app offline searchable manual bundle lives in `packages/shared/src/manual-content.ts`. Snotee integration remains optional/unverified and native OS enforcement is deferred to P11A/P11B.

---

## Table of Contents (All 20 Required Topics — `SYNADEX_MASTER.md` §9)

| # | Anchor ID | Topic | Populated In |
|---|---|---|---|
| 1 | `manual:getting-started` | Getting Started | Phase 1 |
| 2 | `manual:dashboard` | Dashboard Customization | Phase 2 |
| 3 | `manual:exam-setup` | Exam Setup & Custom Builder | Phase 2 |
| 4 | `manual:study-planner` | Intelligent Study Planner | Phase 2 |
| 5 | `manual:question-practice` | Question Practice & Import | Phase 3 |
| 6 | `manual:mock-tests` | CBT Mock Tests & Analysis | Phase 3 |
| 7 | `manual:revision` | Revision & Spaced Repetition (FSRS) | Phase 4 |
| 8 | `manual:flashcards` | Flashcards | Phase 4 |
| 9 | `manual:notes` | Built-in Notes & PDF Annotation | Phase 6 |
| 10 | `manual:snotee` | Snotee Integration | Phase 6 |
| 11 | `manual:ai-features` | Optional AI Features & Logic Mode | Phase 7 |
| 12 | `manual:focus-shield` | Focus Shield & Platform Limits | Phase 5 |
| 13 | `manual:byoc` | Bring Your Own Cloud (BYOC) | Phase 6 |
| 14 | `manual:backup-restore` | Backup & Restore | Phase 1 |
| 15 | `manual:offline-mode` | Offline Mode | Phase 1 |
| 16 | `manual:troubleshooting` | Troubleshooting | Phase 1+ |
| 17 | `manual:shortcuts` | Keyboard Shortcuts | Phase 1+ |
| 18 | `manual:accessibility` | Accessibility | Phase 1+ |
| 19 | `manual:permissions` | Permissions & Privacy | Phase 1+ |
| 20 | `manual:data-export` | Data Export & Deletion | Phase 1+ |

---

## 1. Getting Started (`manual:getting-started`)
_Live (Phase 1)._ First-launch onboarding walks through language, exam, class/level, target date, daily hours, subjects, study mode, dashboard preset, and optional integrations — every nonessential step is skippable and restartable in Settings.

## 2. Dashboard Customization (`manual:dashboard`)
_Live (Phase 2 — Study Hub)._ Reorder dashboard widgets, switch workspaces, inspect score calculation formulas via tooltips, and save preferences locally.

## 3. Exam Setup & Custom Builder (`manual:exam-setup`)
_Live (Phase 2 — Study Hub + Phase 8 — Ecosystem)._ Select starter template packs (CBSE/ICSE/JEE/NEET plus expanded GATE/UPSC/SSC/CUET/BITSAT/NDA packs with `containsPyqs: false`) or build a custom 10-field examination with subjects, chapters, topics, pattern, and marking scheme.

## 4. Intelligent Study Planner (`manual:study-planner`)
_Live (Phase 2 — Study Hub)._ Daily/weekly planning, holiday blocks, goals/habits with disableable streaks, bookmarks, and approval-based auto-reschedule diffs.

## 5. Question Practice & Import (`manual:question-practice`)
_Live (Phase 3 — Practice)._ 14 question formats with KaTeX rendering, source/license attribution, opt-in demo fixtures (explicitly tagged NOT real PYQs), and bulk JSON/CSV/Markdown import with validation preview.

## 6. CBT Mock Tests & Analysis (`manual:mock-tests`)
_Live (Phase 3 — Practice)._ Crash-safe CBT engine, palette, mark for review, JEE partial/negative/numerical grading, 18 real post-test metrics (zero fabricated ranks/percentiles), and 10-category mistake notebook.

## 7. Revision & Spaced Repetition (`manual:revision`)
_Live (Phase 4 — Mastery)._ Real `ts-fsrs` scheduling, daily review queue, retention analytics with accessible table toggle, and lazy `cytoscape` 2D knowledge graph.

## 8. Flashcards (`manual:flashcards`)
_Live (Phase 4 — Mastery)._ Create and review spaced-repetition cards, formulas with `[M,L,T,I,Θ]` dimensional checker, and exact unit converter.

## 9. Built-in Notes & PDF Annotation (`manual:notes`)
_Live (Phase 6 — Library, Web Core)._ Offline Markdown + KaTeX notes with SHA-256 duplicate detection and `perfect-freehand` SVG ink canvas.

## 10. Snotee Integration (`manual:snotee`)
_Optional / Unverified (`shinuXcode/Snote` not publicly verified)._ Isolated behind `ExternalNotesBridge` with zero invented Snotee APIs; built-in Markdown + ink canvas operates independently when Snotee is absent.

## 11. Optional AI Features & Logic Mode (`manual:ai-features`)
_Live (Phase 7 — Assistant)._ 10-step offline Logic-Building trainer across 8 domains; optional AI provider layer disabled by default with explicit outbound consent dialog and human approval gate.

## 12. Focus Shield & Platform Limits (`manual:focus-shield`)
_Live (Phase 5 — Focus, Web Core)._ 10 focus modes, 7 profiles, timestamp-accurate timer, grayscale CSS, PBKDF2 PIN lock + emergency recovery, 4-prompt reflection, and honest disclosure of Web vs native OS limits.

## 13. Bring Your Own Cloud — BYOC (`manual:byoc`)
_Live (Phase 6 — Library, config/ICS layer)._ Local folder/WebDAV config, `.ics` import/export round-trip, and conflict-safe offline storage (Chromium required for File System Access).

## 14. Backup & Restore (`manual:backup-restore`)
_Live (Phase 1+)._ Create checksum-verified backups (optional AES-GCM-256 encryption) covering `entity_records` across both SQLite WASM and Dexie, inspect Restore Preview, and choose merge vs replace.

## 15. Offline Mode (`manual:offline-mode`)
_Live (Phase 1+)._ Self-hosted offline fonts (`.woff2`), Workbox precaching (`66` entries), and local-first operation across P1–P9; external AI APIs and remote sync require network connectivity.

## 16. Troubleshooting (`manual:troubleshooting`)
_Planned in Phase 1+._ Recovering from storage quota warnings, failed sync credentials, denied OS permissions, crashed mock tests, corrupted backups, and exporting opt-in local diagnostics.

## 17. Keyboard Shortcuts (`manual:shortcuts`)
_Planned in Phase 1+._ `Ctrl+K` / `Cmd+K` global command center, CBT navigation keys, focus timer shortcuts, and accessible dashboard reordering.

## 18. Accessibility (`manual:accessibility`)
_Planned in Phase 1+._ Screen reader landmarks, high-contrast theme, text scaling (85%–150%), reduced motion, non-color status indicators, keyboard navigation, and left-handed stylus layout.

## 19. Permissions & Privacy (`manual:permissions`)
_Planned in Phase 1+._ Local-first ownership, optional encryption, why each permission (notifications, UsageStats, local folder, network AI, resource discovery) is requested, and how to revoke permissions immediately.

## 20. Data Export & Deletion (`manual:data-export`)
_Planned in Phase 1+._ Exporting JSON/CSV/Markdown/PDF reports, deleting individual records, clearing caches in Low-Storage Mode, and permanently wiping all local data with confirmation.
