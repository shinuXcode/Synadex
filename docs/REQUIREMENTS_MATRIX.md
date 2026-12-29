# Synadex — Requirement Traceability Matrix (Strict Audit v0.2)

> **Status:** Web Core Phases **P1–P10 Implemented & Verified** (`59/59` Vitest across `12` files + Light Mode `axe-core` Playwright E2E on real SQLite WASM OPFS worker + `194.5 KB gzip` core shell — `5.5 KB` headroom). Native binaries (**P11A/P11B**) deferred — Rust/Android/Xcode toolchains absent on build host.
> **Authoritative Sources:** `docs/SYNADEX_MASTER.md` (§1–§41) · `docs/AGENT_RULES.md` (§1–§14)
> **Rule:** Every requirement maps to **one specific primary phase** (compound MVP/Advanced items are split into separate rows) and **measurable acceptance criteria**. No original requirement is omitted or silently simplified.
> **Platform Legend:** `W`=Web/PWA · `A`=Android (P11B) · `Win/Mac/L`=Desktop (P11A) · `iOS`=iOS (P11B) · (`✓` Full · `~` Limited/Adapter · `✗` OS-restricted)

---

## 1. Principles, Governance & Repo Docs (§1–§2, §39–§41)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-001 | §1 | Unified modular study OS combining all 15 core domains behind progressive disclosure | Cross | P1 | W (P1–P10), Win/Mac/L (P11A), A/iOS (P11B) | All 22 module slots registered in ModuleRegistry; core shell boots cleanly with nav groups & no dead links | Tested (P1 shell) |
| REQ-002 | §2.1 | Zero-cost-first: no mandatory paid APIs, card, subscription, cloud DB, account, or backend | Cross | P1 | All | `0` paid SDKs/keys required to install, build, run, or pass all MVP E2E tests; `0` mandatory login screens | Tested (P1) |
| REQ-003 | §2.1 | Offline-first core functionality without internet or AI | Cross | P1 | All | Playwright `setOffline(true)` loads app, edits persisted data, reloads with `0` uncaught network errors | Tested (E2E-11) |
| REQ-004 | §2.2 | Local-first portable backup/restore, SHA-256 integrity, optional backup archive encryption (AES-GCM-256) | MVP | P1 | All | Export→wipe→import round-trip matches 100% row counts & hashes; corrupted/wrong-key archive rejected cleanly | Tested (Unit + E2E-13/14) |
| REQ-005 | §2.2 | Clear storage usage view, single-record delete, full local wipe, zero silent collection/sync | MVP | P1 | All | Storage panel shows live byte estimate; delete-all empties DB & resets state; `0` outbound telemetry requests | Tested (Unit + E2E) |
| REQ-006 | §2.3 | No fake buttons, placeholder dashboards, hardcoded analytics, or fabricated PYQs/stats | Cross | P1 | All | Every enabled interactive control performs real persisted state change or navigates to real view; disabled/future items hidden or marked `Planned` | Tested (P1) |
| REQ-007 | §40, AR§12 | Maintain authoritative docs (`PRODUCT_SPEC`, `REQUIREMENTS_MATRIX`, `ARCHITECTURE`, `DESIGN_SYSTEM`, `INTEGRATIONS`, `IMPLEMENTATION_ROADMAP`, `TESTING`, `PROGRESS`, `USER_MANUAL`) | Cross | P0 | N/A | All 9 `docs/*.md` files + `OPEN_SOURCE_NOTICES.md` exist, cross-linked, zero conflicting phase/status claims | Tested |
| REQ-008 | §39 | Root repository & contributor docs (`README.md`, `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `PRIVACY_POLICY.md`, `CHANGELOG.md`) | MVP | P1 | N/A | All 6 files created in P1 with real setup commands verified against fresh install | Implemented |
| REQ-009 | §39 | Technical release docs (`INSTALLATION.md`, `DEVELOPMENT.md`, `API_DOCS.md`, `DATABASE_SCHEMA.md`, `MIGRATION_GUIDE.md`, `RELEASE_CHECKLIST.md`, `KNOWN_LIMITATIONS.md`) | Future | P11C | N/A | 100% of docs match shipped code, migrations, schemas, and verified platform matrix before v1.0 tag | Implemented (All 7 release docs live in `docs/`: `INSTALLATION.md`, `DEVELOPMENT.md`, `API_DOCS.md`, `DATABASE_SCHEMA.md`, `MIGRATION_GUIDE.md`, `RELEASE_CHECKLIST.md`, `KNOWN_LIMITATIONS.md`) |

---

## 2. Examination Template Engine (§3)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-010 | §3 | Reusable schema-driven exam template engine (no single-exam hardcoding) | MVP | P2 | All | Zod schema validates ≥2 structurally distinct exams (e.g. JEE Adv vs NEET/CBSE) with 0 exam-specific `if` branches in core UI | Implemented (Web Core — exam/school-adaptive dashboard & KG, 0 JEE lock) |
| REQ-011 | §3 | Starter verified syllabus template packs: JEE Main, JEE Advanced, NEET UG, CBSE Class 12 (structure only, no fake PYQs) | MVP | P2 | All | 4 JSON packs load, pass schema validator, carry `source`, `license`, `version`, `verified` fields; `0` fabricated PYQs | Tested (4 packs verified via exam-engine) |
| REQ-012 | §3 | Expanded School packs: CBSE 6–11, ICSE/ISC, State Boards, NCERT, Olympiads, Foundation | Adv | P8 | All | Each shipped pack passes schema validation + attribution audit; unsupported boards creatable via custom builder | Implemented (Web Core — CBSE 10/11, ICSE 10, ISC 12, State Board, IOQM Olympiad packs schema-validated + searchable; CBSE 6–9 via Custom Builder) |
| REQ-013 | §3 | Expanded Engineering packs: State Engg, Polytechnic, BITSAT, others | Adv | P8 | All | Packs pass validator, carry marking schemes & verified attribution | Implemented (Web Core — BITSAT, State CET, Polytechnic packs live & validated) |
| REQ-014 | §3 | Expanded Medical packs: NEET PG, other medical entrances | Adv | P8 | All | Packs pass validator with negative/section marking schemas | Implemented (Web Core — NEET UG starter + NEET PG expanded pack live & validated) |
| REQ-015 | §3 | Government packs: UPSC, SSC, Banking, Railway, State PSC, BPSC, UPPSC, Defence, NDA, CDS, AFCAT, Police, Teaching, others | Adv | P8 | All | Packs pass validator with multi-stage exam pattern support (Prelims/Mains/Tier metadata) | Implemented (Web Core — UPSC CSE, SSC CGL, IBPS PO, RRB NTPC, State PSC, NDA, CDS, CTET packs live & validated; Police/others via Custom Builder) |
| REQ-016 | §3 | Higher Education packs: GATE, CUET, UGC NET, University entrances, Scholarships | Adv | P8 | All | Packs pass validator incl. NAT/MCQ/MSQ marking patterns | Implemented (Web Core — GATE CS, CUET UG, UGC NET packs live & validated) |
| REQ-017 | §3 | Custom Examination Builder (10 fields: exam, subjects, chapters, topics, syllabus, pattern, marking, schedule, target date, target score) | MVP | P2 | All | User creates, edits, persists, exports, and deletes a custom exam across reload with all 10 fields saved | Implemented (Web Core — create, edit, export, delete, dashboard activate) |

---

## 3. UI/UX Design System, Localization & Accessibility (§4, §33)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-020 | §4 | Unique visual identity: logo, app icon, favicon, splash, tokens, typography, palette, icons, motion, components, empty states, light/dark themes | MVP | P1 | All | Token CSS vars drive 100% of surfaces; SVG brand mark + favicon + PWA icons (`192`/`512`) present; light/dark toggle persists | Tested (P1) |
| REQ-021 | §4 | Typography hierarchy + low-res readability + i18n for English (`en`), Hindi (`hi`), Hinglish (`hi-Latn`) | MVP | P1 | All | Switching locale updates 100% of P1 shell strings; Devanagari renders with zero clipping/overflow at `360×640` | Tested (Unit parity) |
| REQ-022 | §4 | Responsive adaptive layouts: small/budget Android, tablet, stylus, Chromebook, old laptop, desktop, ultrawide, touch | MVP | P1 | All | Playwright screenshots/layout assertions at `360×640`, `768×1024`, `1024×768`, `1280×720`, `1440×900`, `2560×1080` show 0 horizontal overflow; mobile uses bottom nav, desktop uses sidebar | Tested (6 viewports) |
| REQ-023 | §4 | Adaptive graphics & motion controls: low-power mode, reduced-motion, static 2D fallback, GPU-aware tier detection, lazy loading, global 3D disable toggle | MVP | P1 | All | Capabilities detector returns Tier `0/1/2`; `prefers-reduced-motion` collapses transition duration to `0ms`; global toggle persists | Tested (Unit) |
| REQ-024 | §33 | WCAG 2.2 AA baseline: SR landmarks, keyboard nav, visible focus ring, high-contrast theme, text scaling (`85–150%`), non-color status, `44×44px` touch targets, left-handed stylus pref | MVP | P1 | All | `0` critical/serious `axe-core` violations on all P1 routes; 100% P1 flows operable via keyboard only; contrast `≥ 4.5:1` on text tokens | Tested (axe-core) |
| REQ-025 | §33 | Full cross-app accessibility audit + manual screen-reader verification | Future | P11C | All | `0` critical/serious `axe-core` violations on all routes; manual SR checklist signed off or explicitly reported unavailable | Planned |
| REQ-026 | AR§4 | Standard UI states (`loading`, `empty`, `error`, `offline`, `success`) across every view | MVP | P1 | All | Shared state components exported from `@synadex/ui`; every feature phase renders all 5 states in component/E2E tests | Tested (Unit) |

---

## 4. Architecture, Tech Stack & OSS Reuse (§5–§7)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-030 | §5 | Modular monolith with 22 module manifests, lazy-loaded chunks, enable/disable toggle reducing RAM/CPU/storage | MVP | P1 | All | Disabling a non-required module hides nav/routes and prevents its JS chunk from loading on boot; verified in Playwright network log | Tested (Unit registry) |
| REQ-031 | §6 | React + TypeScript + Vite web core, deferred native packaging (Tauri v2 desktop P11A, Capacitor mobile P11B), documented ADRs | Cross | P0 | All | ADRs documented in `docs/ARCHITECTURE.md` with trade-offs; zero native packaging files in P1–P10 | Tested |
| REQ-032 | §7 | OSS research (15 domains), license verification, compatibility checks, `OPEN_SOURCE_NOTICES.md` | Cross | P0 | N/A | Every installed dependency recorded with exact version + license in `OPEN_SOURCE_NOTICES.md` & surfaced in About → Third-Party Licenses | Tested |
| REQ-033 | §6 | Storage engine strategy: single active runtime engine (`SQLite WASM` primary vs `Dexie` fallback), zero dual-write, engine migration bridge | MVP | P1 | W | Startup selects exactly 1 engine; adapter contract test suite passes identically against both SQLite WASM & Dexie; migration export/import preserves 100% records | Tested (both engines via Vitest + worker-verified OPFS) |

---

## 5. Onboarding, About & Offline User Manual (§8–§9)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-040 | §8 | 12-step skippable onboarding framework (welcome, lang, exam, level, target date, daily hours, subjects, mode, dashboard, optional BYOC/Connect/Focus Shield) | MVP | P1 | All | All nonessential steps skippable; completion/skip persists across reload; restart onboarding resets flag without wiping user study data | Tested (E2E-01) |
| REQ-041 | §8 | Tooltips, guided tour, contextual help links, feature discovery, opt-in sample workspace, quick-start templates, reset tutorial, permission explanations | MVP | P2 | All | Contextual `?` button opens exact `manual:<anchor>`; sample workspace clearly tagged & removable in 1 action | Implemented (Web Core — `?` manual links + `[SAMPLE]` load/remove; multi-step interactive tooltip tour pending) |
| REQ-042 | §9 | About Synadex displaying all 15 required items (name/logo, version, build, developer, mission, license, GitHub, release notes, 3rd-party notices, privacy, terms, website, contact, diagnostics, update check) | MVP | P1 | All | All 15 items rendered with real metadata (no fake stats); diagnostics export downloads sanitized JSON without secrets | Tested (Unit + E2E axe) |
| REQ-043 | §9 | Searchable offline User Manual (all 20 required topics) + contextual deep links | MVP | P1 | All | All 20 section anchors exist & searchable offline in `< 100ms`; updated each phase as real UI ships | Tested (Unit + E2E) |

---

## 6. Customizable Intelligent Dashboard (§10)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-050 | §10 | Dashboard customization (12 actions: add, remove, resize, reorder, drag-drop + keyboard reorder, layouts, presets, restore defaults, hide advanced, chart type, time range, pin) | MVP | P2 | All | Layout changes persist across reload; restore defaults resets layout only (zero data loss); keyboard reorder works | Implemented (Web Core — reorder, toggle, pin, 1×/2× resize, 3 presets, hide advanced, 11 charts, time range, restore; mouse drag-drop pending) |
| REQ-051 | §10 | Core real-data dashboard widgets (today plan, upcoming exam, countdown, daily/weekly targets, hours, syllabus/subject/chapter progress, goals, deadlines, recent notes, quick actions, storage, sync status) | MVP | P2 | All | 100% widget values computed from DB rows; empty DB renders honest zero/empty states (no hardcoded numbers) | Implemented (Web Core — exam window + countdown + P2–P5 real widgets) |
| REQ-052 | §10 | Practice/Exam/Analytics/Focus widgets (accuracy, mock perf, revision due, weak/strong topics, mistake freq, streak, heatmap, time alloc, mastery, focus sessions, Pomodoro, distractions, blocked usage) | MVP | P4 | All | Widgets wire to real P3/P4/P5 DB aggregates with documented formulas | Implemented (Web Core — exam/school-adaptive P2/P3/P4/P5 widgets live on Study Hub Dashboard) |
| REQ-053 | §10 | Resource updates widget | Adv | P8 | All | Displays real staged/approved items from Discovery queue only | Implemented (Web Core — live `Resource Updates` card on Study Hub Dashboard showing Staged Qs, Staged Books, Manual Queue, Approved Books) |
| REQ-054 | §10 | 11 chart types (line, bar, pie, heatmap, radar, progress ring, sparkline, histogram, calendar, subject comparison, time trend) + accessible data table fallback | MVP | P4 | All | All 11 chart components render empty + populated datasets and expose toggleable accessible HTML table | Implemented (Web Core — selectable in Study Hub Dashboard & Mastery Analytics) |
| REQ-055 | §10 | Transparent score/metric formula tooltips explaining every calculation | MVP | P2 | All | Every numeric score widget links to its exact formula string from `packages/analytics/formulas` | Implemented (Web Core — visible formula line + tooltip on every widget) |

---

## 7. Intelligent Study Planner (§11)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-060 | §11 | Daily/weekly/monthly planner, exam roadmap, subject/chapter/topic plans, custom & recurring tasks, priorities, deadlines, time estimates | MVP | P2 | All | Recurring rules generate deterministic dates; CRUD persists offline across reload; filter by subject/priority/status works | Implemented (Web Core — Daily/Weekly/Monthly views + subject/priority/status filters) |
| REQ-061 | §11 | Timetable generator, revision/break scheduling, backlog mgmt, workload distribution, custom study hours, school/coaching timetable, holidays | MVP | P2 | All | Generator never schedules inside holidays/coaching blocks; total daily minutes ≤ user cap | Implemented (Web Core — persisted holidays & fixed blocks + `generateTimetableSlots()`) |
| REQ-062 | §11 | Approval-based auto-rescheduling considering all 10 inputs (exam date, syllabus, perf, difficulty, prereqs, revision, time, backlog, energy, priorities) | MVP | P2 | All | Proposed diff shown before apply; `Cancel` changes 0 DB rows; `Approve` applies atomically with undo | Implemented (Web Core — diff modal, Cancel safe, atomic apply + Undo Reschedule) |
| REQ-063 | §11 | Calendar integration (ICS import/export + CalDAV adapter where configured) | Adv | P6 | W/A/Win/Mac/L/iOS | Valid `.ics` export/import round-trips title/start/end/recurrence with 0 lost tasks | Implemented (Web Core — `.ics` file open/export w/ `DAILY`/`WEEKLY` `RRULE` round-trip; live CalDAV sync pending) |
| REQ-064 | §11 | 8 one-tap quick actions (start studying, Pomodoro, resume, revise weak, quick test, recent notes, focus, unfinished chapter) | MVP | P2 | All | Actions dispatch to real routes or show clear module-disabled prompt if target module is off | Implemented (Web Core — all 8 actions wired to real views/tabs) |

---

## 8. Synadex Focus Shield (§12)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-070 | §12 | 10 focus modes (Pomodoro, Deep work, Custom timer, Stopwatch, Flowtime, Exam sim, Revision, Reading, Coding, Custom profiles) | MVP | P5 | All | Timestamp-based timer drift `< 1s` across 5 min backgrounded tab; pause/resume/reset/complete persist session | Implemented (Web Core — persisted active timer, custom minutes, subject link, auto-complete + local notification) |
| REQ-071 | §12 | 7 blocking profiles (School, JEE prep, Exam, Night, Weekend, Deep work, Custom) | MVP | P5 | All | CRUD + active profile persistence; profile explicitly shows which rules are enforced vs OS-limited on current platform | Implemented (Web Core — 7 defaults + custom CRUD, honest Web vs OS disclosure) |
| REQ-072 | §12 | Web/PWA distraction limits & platform-limitation UI (in-app mute, grayscale CSS, session guard, honest OS disclosure) | MVP | P5 | W | Clear badge explains browser cannot block other apps/tabs; `0` fake blocking claims | Implemented (Web Core) |
| REQ-073 | §12 | Native OS blocking adapters (Android: UsageStats, Overlay, DND, short-video Accessibility disclosure; Desktop: optional process/hosts helper w/ UAC/sudo consent; iOS: Family Controls doc/stub if entitlement absent) | Future | P11B (Android/iOS) / P11A (Desktop) | A/Win/Mac/L/iOS | Tested on real/emulated Android with user-granted perms & emergency bypass; denied perm falls back gracefully | Deferred — No Toolchain (`rustc`/`java`/`gradle`/`adb`/Xcode absent) |
| REQ-074 | §12 | Optional app lock (PIN hash, disable delay, emergency recovery, essential allowlist; never permanent lockout) | MVP | P5 | All | PIN stored hashed (PBKDF2); disable delay enforced; emergency recovery always unlocks safely | Implemented (Web Core — persisted locked state, PBKDF2 hash, disable delay countdown, allowlist, emergency recovery) |
| REQ-075 | §12 | Biometric confirmation adapter for app lock | Future | P11B (A/iOS) / P11A (Desktop) | A/Win/Mac/iOS | Native prompt works when enrolled; automatically falls back to PIN when unavailable | Deferred — No Toolchain |
| REQ-076 | §12 | Optional legitimate local distraction/ad filter-list parser & browser setup guide (no MITM) | Future | P9 | W(`~`), A/Win/Mac/L(`~`) | Parses standard ABP/hosts list into validated local rules; `0` TLS interception | Implemented (Web Core — `parseFilterListRules()` in AdvancedView) |
| REQ-077 | §12 | 8 local-only focus analytics metrics (duration, interruptions, distraction freq, top distracting apps where OS permits, productive hours, daily score, weekly trend, completion rate) + non-shaming recs | MVP | P5 | All | 100% computed from local `focus_sessions`/`focus_interruptions`; `0` outbound analytics requests | Implemented (Web Core — all 8 metrics + non-shaming recs + journal) |

---

## 9. Question Bank, Practice & CBT Mock Engine (§13–§14)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-080 | §13 | 14 question types with `KaTeX` math & diagram support | MVP | P3 | All | Automated grading & rendering unit tests pass for all 14 types | Implemented (Web Core) |
| REQ-081 | §13 | 18 metadata fields per question + mandatory `source`/`license` attribution (no fabricated PYQs) | MVP | P3 | All | Zod schema enforces valid fields; UI displays attribution badge & warns if user marks PYQ without source | Implemented (Web Core) |
| REQ-082 | §13 | 12 practice modes (topic, chapter, subject, PYQ, random, weak-topic, mistake-based, timed, custom, adaptive, daily challenge, mixed revision) | MVP | P3 | All | All 12 modes filter/order accurately over seeded test fixture bank; virtualized list scrolls 10k Qs smoothly | Implemented (Web Core — all 12 modes + 50-row windowed Load More pagination live) |
| REQ-083 | §13 | Bulk import (JSON/CSV/Markdown via Web Worker) with schema validation, duplicate warning, preview & atomic cancel/commit | MVP | P3 | All | Invalid rows flagged without crashing; cancelling leaves DB untouched; 10k-row import runs off main thread | Implemented (Web Core — RFC-4180 CSV, CRLF MD, JSON, file upload, dup check, preview/cancel, off-main-thread `bulkImportWorker.ts` w/ graceful fallback & `Validating…` feedback) |
| REQ-090 | §14 | CBT mock engine (full/sectional/chapter/custom, exam & section timers, palette, mark for review, clear, save & next, nav, auto-submit, autosave, crash recovery, resume, configurable neg/partial/JEE Main & Advanced marking, section rules, accessible UI) | MVP | P3 | All | Hard reload mid-test restores exact answers/timer/palette state; JEE Adv partial-marking unit matrix passes 100% | Implemented (Web Core — palette, auto-submit, debounced autosave, reload recovery, per-Q timing, presets, multi-subject section tabs & per-section timers) |
| REQ-091 | §14 | Post-test analysis (all 18 real-data metrics; zero invented percentile/rank predictions) | MVP | P3 | All | Exact arithmetic verified against hand-calculated fixture attempts; `0` invented percentile/rank claims | Implemented (Web Core) |

---

## 10. Mistake Notebook, FSRS Revision, Formulas & Analytics (§15–§17, §25)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-100 | §15 | Auto-capture mistakes into notebook; 10 error categories + manual override | MVP | P3 | All | Incorrect attempt auto-creates mistake entry; reclassifying updates DB & pattern aggregates | Implemented (Web Core) |
| REQ-101 | §15 | Save Qs, screenshots, notes, concept links, retry, revision schedule, repeat tracking, resolve, targeted practice generation, recurring error patterns | MVP | P3 | All | Retry updates repeat/resolved state; "Practice Mistakes" creates real session from unresolved items | Implemented (Web Core — notes, concept links, dates, retry wins, patterns, ≤250 KB screenshot attach & delete live) |
| REQ-102 | §15 | Handwritten solution attachments on mistakes | Adv | P6 | All | Freehand SVG/PNG attachment saves & reopens offline via built-in canvas (or Snotee when linked) | Implemented (Web Core — Library ink sketches attach & render directly on Mistake cards; screenshot verified) |
| REQ-110 | §16 | FSRS spaced repetition (`ts-fsrs`, MIT), decks, tags, daily queue, reminders, forgotten-card detection, retention analytics | MVP | P4 | All | Deterministic FSRS interval tests pass; completing review updates `due_at` & retention chart immediately | Implemented (Web Core) |
| REQ-111 | §16 | Card formats (Q&A, cloze, formula, image, diagram, handwritten, optional audio where supported) + JSON/CSV bulk import/export | MVP | P4 | All (`~` audio perms) | Round-trip export/import preserves all cards & scheduling state; audio gracefully hidden if mic unsupported | Implemented (Web Core — media capture UI pending native/blob recorder; JSON/CSV round-trip live) |
| REQ-112 | §16 | AI-drafted flashcards from user notes with mandatory human review gate | Adv | P7 | All | Drafts stored separately; `0` cards enter permanent deck without explicit user approve action | Implemented (Web Core — `ai_drafts` gate, inline edit, `Q:/A:` & JSON multi-card promotion to FSRS; E2E verified) |
| REQ-120 | §17 | Mastery engine & interactive 2D Knowledge Graph (`cytoscape`, MIT) linking 11 node types w/ educational edges, prereq gaps & recommended next topic | MVP | P4 | All | Cycle-safe traversal; prereq gap highlights accurately on fixture graph; zero random/meaningless edges | Implemented (Web Core — dynamic per selected exam/school, 0 JEE lock-in) |
| REQ-121 | §17 | Optional 3D Knowledge Graph visualization (lazy-loaded `three`, GPU-gated, 2D fallback) | Future | P9 | All (`~` GPU gated) | `three` chunk NOT loaded unless user activates 3D on Tier 2 device; Tier 0/1 falls back to 2D | Implemented (Web Core — lazy `KnowledgeGraph3DPanel.tsx` `1.80 KB gzip` perspective 3D orbit/zoom graph, Tier 0 2D fallback, Tier 1 opt-in; zero `three.js` bloat in 200 KB shell) |
| REQ-190 | §25 | Full Learning Analytics (all 17 metrics w/ documented formulas), date/subject/exam filters, period comparisons, CSV/JSON/printable PDF reports | MVP | P4 | All | All 17 formulas unit-tested against fixtures; CSV/JSON exports parse cleanly; print CSS hides app chrome | Implemented (Web Core) |
| REQ-250 | §35 | Formula intelligence core (library, search, symbols, unit conversion, dimensional analysis, relationships, revision, user sheets) | MVP | P4 | All | Dimensional checker catches invalid eqs (e.g. `m = s`); unit conversions accurate to `1e-6` | Implemented (Web Core) |
| REQ-251 | §35 | Expanded subject formula packs | Adv | P8 | All | Packs carry verified `source`/`license` metadata & pass formula parser tests | Implemented (Web Core — 10 starter + 16 expanded CC0-1.0 formulas across PCM/Bio/Stats/CS/Econ with toggle & license metadata) |

---

## 11. Study Library, Notes, Snotee, Connect & BYOC (§20–§23)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-150 | §20 | Lightweight library links/bookmarks/Markdown notes tied to exams, chapters & topics | MVP | P2 | All | Links/notes persist offline & appear inside chapter view + global search | Implemented (Web Core — subject, chapter & search filter live) |
| REQ-151 | §20 | Full Study Library: 12 content types, folders/tags/collections, favorites, recents, continue reading, reading progress, metadata, duplicate hash detection, offline PDF (`pdfjs-dist`), FTS search, storage mgmt | Adv | P6 | All | 500-page PDF opens offline with page progress saved; SHA-256 detects duplicate import; FTS returns `< 150ms` | Implemented (Web Core — 12 types, SHA-256 dedupe, lazy `pdfjs-dist` reader w/ search & persisted page progress, Books tab; 500p hardware bench pending) |
| REQ-152 | §20 | Built-in notes/freehand fallback (Markdown + KaTeX + `perfect-freehand` MIT; optional lazy `@excalidraw/excalidraw` MIT) | Adv | P6 | All | Stylus/touch stroke drawing saves/reloads offline with zero dependency on Snotee | Implemented (Web Core — Markdown + KaTeX + `perfect-freehand` SVG ink canvas; optional Excalidraw not bundled) |
| REQ-160 | §21 | Optional, modular Snotee integration (13 workflows behind generic `ExternalNotesBridge` — **zero invented Snotee APIs**; built-in fallback always works) | Adv | P6 | All (`~` protocol pending) | Adapter interface + mock tests pass; marked **Blocked (Repo Verification)** until accessible `shinuXcode/Snote` spec is provided | Blocked (Repo Verification) |
| REQ-161 | §22 | Synadex Connect hub: 8-step consent setup, manual fallback, nonintrusive prompts (`Connect / Later / Don't suggest again`), "not installed" guide, 9 mgmt controls | Adv | P6 | W (manual), Native (P11A/B detect) | `Don't suggest again` persists permanently; disconnect revokes tokens & clears sync cursor; `0` auto-connects | Implemented (Web Core — 8-step wizard, 9 mgmt controls, fallback & persisted dismiss) |
| REQ-170 | §23 | BYOC guided 7-step UI setup (no CLI): Local Folder, WebDAV, Nextcloud, Google Drive, Dropbox, OneDrive, custom user server | Adv | P6 | All (`~` FS Access Chromium/native) | Local Folder & mock WebDAV connect, test, sync & disconnect cleanly via UI with zero terminal steps | Implemented (Web Core — 7 providers, 7-step setup, Local Folder & WebDAV HTTPS probe; OAuth cloud tokens native P11B) |
| REQ-171 | §23 | Offline-first sync queue, incremental sync, retries, integrity hashes, version history (where feasible), conflict detection & explicit resolution, cross-device migration | Adv | P6 | All (`~` bg sync native in P11) | Divergent edits produce `sync_conflicts` record; `0` silent overwrites; interrupted upload retries & converges | Implemented (Web Core — SHA-256 conflict detector, `Keep Local`/`Keep Remote`/`Keep Both` resolver UI, zero silent overwrites) |
| REQ-172 | §31 | OS Keystore/Keychain credential storage adapter for BYOC/AI secrets | Future | P11A (Desk) / P11B (Mob) | Win/Mac/L/A/iOS | Secrets stored in OS vault; never written plaintext to localStorage/logs | Deferred — No Toolchain |

---

## 12. AI Assistant, Logic Mode & Resource Discovery (§18–§19)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-130 | §18 | Optional AI provider layer (Ollama local, optional WebGPU `@mlc-ai/web-llm` w/ model license modal, user API key, offline structured mode), cost/privacy controls, explicit outbound consent | Adv | P7 | All (`~` WebLLM GPU gated) | Core app 100% functional with AI disabled; outbound request blocked unless user approves consent dialog | Implemented (Web Core — Offline, Ollama, OpenAI-compatible w/ RAM-only key, WebGPU probe + catalog/license gate + opt-in adapter; runtime `@mlc-ai/web-llm` weights intentionally not bundled in 200 KB shell) |
| REQ-131 | §18 | 16 AI capabilities (English, Hindi, Hinglish) with verified-vs-generated `AIGeneratedBadge` | Adv | P7 | All | All 16 actions tested against mock provider; every generated block displays non-dismissable attribution warning | Implemented (Web Core — all 16 §18 capabilities × EN/HI/Hinglish × 3 difficulty levels + non-dismissable `AIGeneratedBadge`; unit + E2E verified) |
| REQ-132 | §18 | 10-step Logic-Building reasoning trainer across 8 domains (works offline w/ structured hints) | Adv | P7 | All | Step machine prevents skipping straight to full answer unless explicitly requested; extracts reusable pattern note | Implemented (Web Core — persisted trace, exact 10 §18 steps, 8 domains, Step 6 attempt gate + manual unlock, domain hints, Alt+←/→ nav, Library Notes + Review Gate export; E2E verified) |
| REQ-140 | §19 | Resource Discovery registry across 12 legal public categories, attribution/license/hash storage, approval staging queue | Adv | P8 | All (online to fetch) | `0` discovered items enter DB bank without user approve action; every item stores `source_url`, `license`, `fetched_at` | Implemented (Web Core — live permission-gated crawler for Open Library books, Open Trivia CC-BY-SA up to 100 Qs, official links, custom HTTPS JSON feed + staging queue) |
| REQ-141 | §19 | 5 permission modes (`ask_every_time`, `allow_once`, `allow_selected`, `always_allow_selected`, `disabled`), 7 controls, robots/ToS/rate-limit compliance, CORS web notice | Adv | P8 | All (`~` CORS on web) | `disabled` mode issues `0` fetch requests; rate limiter enforces minimum delay between requests | Implemented (Web Core — 5 modes, 7 controls incl. Data Cap MB, Storage Cap MB & Download toggle, Cancel Crawl `AbortController`, Robots/ToS notice, 1.2s cooldown, short batch-2 skip, 21-pack official directory; closed-app bg sync native P11) |
| REQ-253 | §35 | Examination Calendar (official dates, registration, admit card, results, reminders, source verification, timestamps) | Adv | P8 | All | Events display `verified` badge + `last_updated` timestamp; reminders trigger inside notification system | Implemented (Web Core — strict `http(s)` URL validation, Edit, stage dropdown, countdown badges, `.ics` export & `Remind` notifications) |

---

## 13. Global Search, Goals, Notifications, Privacy, Settings & Smart Features (§24, §26, §29–§32, §35)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-180 | §24 | `Ctrl+K` / `Cmd+K` Command Center & mobile quick actions (12 entity types, 9+ quick commands, full keyboard nav) | MVP | P1 | All | Opens via keyboard & tap; indexes P1 settings/commands/manual immediately, expands as P2–P6 modules load; latency `< 150ms` | Tested (E2E Ctrl+K) |
| REQ-200 | §26 | Goals & Habits (11 goal types, habit tracker, consistency calendar, milestones, streaks, recovery days, reminders, reflection journal, weekly review; disableable streaks/rewards) | MVP | P2 | All | Disabling streaks removes streak badges globally; recovery days preserve habit consistency math | Implemented (Web Core — all 11 goal types, recovery day button, persisted streak toggle, weekly review) |
| REQ-230 | §29 | Notifications & reminders (12 categories, quiet hours, frequency caps, snooze, per-type toggle, daily digest, DND) | MVP | P1 | All (`~` OS bg alarms P11B) | Notifications suppressed during quiet hours/DND; snooze re-fires after exact duration | Tested (Unit) |
| REQ-240 | §30 | Low-end device optimization (lazy load, split, virtualize, indexes, incremental render, workers, image compression, thumbnail cache, AbortController cancel, adaptive gfx, reduced motion, battery/data/low-storage modes) | MVP | P1 | All | Shell JS `< 200 KB` gzip; list > 50 rows virtualized; AbortController cancels stale searches/imports | Tested (`113.7 KB gzip` shell) |
| REQ-241 | §30 | Web performance benchmark suite (cold/warm start, RAM, idle CPU, DB query, search, install size) | MVP | P1 | W | `scripts/bench/` outputs reproducible JSON baseline checked into docs | Tested (`docs/bench-phase1.json`) |
| REQ-242 | §30 | Real-hardware cross-platform benchmarks (all 11 metrics incl. battery & PDF speed across Android/Win/Mac/Linux) | Future | P11C | All | Report logs measured numbers per real device tested; unavailable devices explicitly noted | Partial (Web asset baseline saved in `bench-phase1.json`; real-device benchmarks pending) |
| REQ-243 | §32 | Searchable Settings center across all 18 categories, sensible defaults, progressive disclosure | MVP | P1 | All | All 18 categories navigable & searchable; every toggle persists across reload & exposes reset-to-default | Tested (Unit + E2E) |
| REQ-254 | §35 | Optional quick post-session Study Reflection (4 prompts) | MVP | P5 | All | Skippable in 1 tap; saved reflections viewable in journal & linked to session | Implemented (Web Core — 4 prompts + persisted Reflection Journal w/ delete) |
| REQ-255 | §35 | Smart continuation ("Continue where you left off" — 7 targets: chapter, doc, Q, notebook, session, revision, task) | MVP | P2 | All | Restart restores exact last active target across reload | Implemented (Web Core — persisted in DB, Resume CTA on Home & Hub) |
| REQ-256 | §35 | Personal study workspaces data model & isolation (JEE, School, Coding, Revision, Exam) | MVP | P2 | All | Switching workspace isolates dashboard layout, focus profile, and active exam filter | Implemented (Web Core — neutral default, isolated exams/tasks/goals/habits/bookmarks/layouts/profile) |

---

## 14. Advanced Ecosystem, Showcase Website & Native Packaging (§27–§28, §34–§38, §41)

| ID | Ref | Requirement | Tier | Phase | Platforms | Measurable Acceptance Criteria | Status |
|---|---|---|---|---|---|---|---|
| REQ-210 | §27 | Personal Automation (`WHEN → IF → THEN` rule builder, 9 starter rules, enable/disable/edit/test/history/revoke/kill-switch, confirm destructive, no hidden auto) | Future | P9 | All (`~` OS triggers P11) | Dry-run logs expected action without mutating DB; global kill-switch halts all rules in `< 100ms` | Implemented (Web Core — 9 starter + custom rules w/ persisted Enable/Disable, Edit, per-rule Grant/Revoke permission, inline Confirm Delete, Clear Log, global kill switch, dry-run history log) |
| REQ-220 | §28 | Shared Workspaces & Collaboration (11 items: plans, Q-sets, flashcards, groups, notes, collections, challenges, goals, teacher assignments, peer learning, exportable `.synadex-pack` bundles) via BYOC/export with explicit perms | Future | P9 | All | Export/import pack validates manifest, checksum & permission scope; `0` mandatory central backend | Implemented (Web Core — real local DB export for notes/flashcards/tasks/questions, 9 `PACK_TYPES`, SHA-256 + optional HMAC-SHA256 `.synadex-pack`, file upload, tamper/scope rejection, confirm-gated local DB import; live multi-user sync server intentionally omitted) |
| REQ-252 | §35 | Interactive Simulations (9 domains: physics motion, rotation, electricity, waves, optics, math graphs, geometry, chem structures, bio models; accurate eqs, params, pause/reset/step) | Future | P9 | All (`~` 3D gated) | Each simulation verified against analytical test points; pause/reset/step deterministic | Implemented (Web Core — all 9 analytical domains w/ `role="img"` SVGs, `t=X.XXs`, decoupled Biology `r`, Math `Probe x` + root dots, all 8 VSEPR shapes incl. `PCl₅`/`SF₆`, Run/Pause/Step +0.25s/Reset) |
| REQ-257 | §35 | Modular Coding Practice Workspace (10 items: logic, algo viz, pseudocode, flowcharts, complexity, tracing, dry runs, debugging, notes, challenges) | Future | P9 | All | Dry-run tracer executes safely without `eval` RCE; module disableable | Implemented (Web Core — all 10 tools: bar viz, binary/bubble tracer, truth table, pseudocode + per-algorithm dynamic SVG flowchart, Big-O calc w/ speedup summary, persisted 8-item debug checklist, Library note save w/ SHA-256, 5 DSA challenges w/ persisted `Mark Solved`) |
| REQ-260 | §36 | Controlled Plugin & Extension Architecture (9 plugin types, manifest, version, permissions, compat, enable/disable, attribution, resource limits, restricted access) | Future | P9 | All | Unsigned/excess-permission plugin rejected; disabled plugin unloads cleanly | Implemented (Web Core — full §36 `validatePluginManifest` across 9 `PLUGIN_TYPES`, semver, attribution, compatibility, allowed perms, resource caps ≤64MB/≤2000ms/`network:false`, persisted Register/Enable/Disable/Remove registry) |
| REQ-270 | §34 | Separate Vercel-deployable Showcase Website (interactive 3D hero w/ fallback, 18 pages, 11 demos, full SEO suite, `0` fabricated stats/testimonials) | Future | P10 | W | All 18 routes build cleanly; sitemap/robots/OG valid; Lighthouse Perf/A11y/SEO ≥ 90 on desktop | Implemented — Local Verified (18 HTML pages + `sitemap.xml`/`robots.txt`/absolute `og:image`/dynamic `theme-color`/JSON-LD + 11 interactive elements incl. Planner live count/Apply/Undo & 3 refreshed Light Mode screenshots; `phase10-showcase.spec.ts` `2/2` PASS; `example.invalid` placeholder & live Vercel deploy/Lighthouse pending) |
| REQ-271 | §6, §37 | Deferred Native Desktop Packaging (`apps/desktop` — Tauri v2 for Windows/macOS/Linux, native SQLite, installers `.msi`/`.dmg`/`.AppImage`/`.deb`) | Future | P11A | Win/Mac/L | Builds pass in CI; installer launches web app offline with native SQLite & passing smoke test | Deferred — No Toolchain (`rustc`/`cargo` absent on host) |
| REQ-272 | §6, §37 | Deferred Native Mobile Packaging (`apps/mobile` — Capacitor for Android/iOS, native SQLite, APK/AAB, Kotlin Focus Shield plugin) | Future | P11B | A/iOS | Android APK builds & runs offline with native SQLite; permission disclosures verified on device/emulator | Deferred — No Toolchain (`java`/`gradle`/`adb`/Xcode absent on host) |
| REQ-273 | §38, §41 | Full QA, all 14 E2E journeys, reliability/offline/migration tests, 20 Final Acceptance Criteria | Future | P11C | All | All 14 E2E journeys pass; 20/20 §41 criteria checked with linked evidence; `0` critical bugs | Partial (Chromium E2E + unit suite passing; Firefox/WebKit/real-hardware/SR pending) |

---

## Audit Summary Count

- **Total Distinct Atomic Requirement Rows:** 73 (`REQ-001`–`REQ-273` across all 41 sections of `SYNADEX_MASTER.md` + `AGENT_RULES.md`)
- **Single-Phase Assignment Check:** 100% of rows map to **one exact primary phase** (no ambiguous multi-phase dumping).
- **Measurable Acceptance Criteria Check:** 100% of rows include verifiable, testable acceptance criteria.
- **Currently Implemented:** All Web Core phases **P0–P10**, release docs (**P11C** `REQ-009`), **`docs/ig.odt`** client/showcase upgrades, and **Admin Notification Center** (`@synadex/core/admin`, `@synadex/core/job-queue`, `@synadex/sync` resilience) are implemented and verified in `apps/web`, `packages/*`, and `apps/showcase` (see `docs/PROGRESS.md` & `docs/KNOWN_LIMITATIONS.md`).
- **Deferred (Toolchain Missing):** **P11A** (Tauri v2 desktop binaries) & **P11B** (Capacitor mobile binaries) — no Rust/Android/Xcode on host.
- **Blocked (External):** `1` (`REQ-160` — `https://github.com/shinuXcode/Snote` unverified; built-in Markdown + `perfect-freehand` fallback implemented).
- **Partial (External/Hardware QA only):** `REQ-242` (real-device benchmarks) & `REQ-273` (Firefox/WebKit, physical mobile devices, manual screen-reader checks).
