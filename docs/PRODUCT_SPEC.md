# Synadex — Consolidated Product Specification

> **Status:** Phase 0 — Architecture & Planning (No application features implemented yet)
> **Authoritative Sources:** [`docs/SYNADEX_MASTER.md`](./SYNADEX_MASTER.md) (WHAT to build) · [`docs/AGENT_RULES.md`](./AGENT_RULES.md) (HOW to build it)
> **Version:** 0.1.0 (Phase 0 Baseline)

---

## 1. Mission & Product Identity

**Synadex** is a unified, local-first, offline-first intelligent study operating system for Indian competitive examinations and school education. It replaces fragmented study tools with one modular, fast, zero-cost-first ecosystem combining:

1. Exam preparation (reusable template engine)
2. Intelligent study planning
3. Question practice
4. CBT mock examinations
5. Handwritten notes (via optional Snotee integration + built-in fallback)
6. PDF annotation & study library
7. Optional AI-powered learning & logic-building mode
8. Focus management (**Synadex Focus Shield**)
9. Digital wellbeing & distraction analytics
10. Permission-based resource discovery
11. Real-data performance analytics & mistake intelligence
12. Knowledge graph & mastery engine
13. Personal automation (`WHEN → IF → THEN`)
14. Application interconnection (**Synadex Connect** + BYOC)
15. Offline-first portable data management

The product must remain minimalist and easy to use via progressive disclosure, smart defaults, and optional disableable modules.

---

## 2. Non-Negotiable Constraints

### 2.1 Cost & Infrastructure
- Zero-cost-first architecture; no mandatory paid APIs, credit cards, subscriptions, cloud databases, Synadex accounts, or backend servers.
- No vendor lock-in or hidden infrastructure costs.
- Core functionality works fully offline and without any AI provider.

### 2.2 Data Ownership & Privacy
- Local-first storage by default; optional Bring Your Own Cloud (BYOC).
- Portable open export formats (JSON, CSV, Markdown, PDF where applicable), full backup/restore with preview & verification, optional client-side encryption.
- Clear storage management, individual and full local deletion, data retention controls.
- Zero silent data collection, zero mandatory telemetry, zero unauthorized sync or auto-connection.
- Focus analytics remain local by default.

### 2.3 Product Quality
- Real, persistent functionality only — no fake buttons, placeholder dashboards, hardcoded/mock analytics, fabricated PYQs, fabricated percentile/rank predictions, fabricated testimonials/stats, or incomplete integrations disguised as complete.
- Minimal dependencies, no premature microservices, no excessive animations or forced 3D on low-end hardware, no unnecessary registration walls.
- Never expose credentials/API keys in frontend code or source control.

---

## 3. Tier Classification (MVP vs Advanced vs Future)

Every requirement in `docs/SYNADEX_MASTER.md` is preserved without omission or silent simplification and classified into one of three release tiers (mapped to exact phases in [`docs/REQUIREMENTS_MATRIX.md`](./REQUIREMENTS_MATRIX.md) and [`docs/IMPLEMENTATION_ROADMAP.md`](./IMPLEMENTATION_ROADMAP.md)):

| Tier | Definition | Target Phases |
|---|---|---|
| **MVP** | Core offline-first study OS: shell, design system, local DB, backup/restore, onboarding, About, manual, exam template engine (incl. custom builder, JEE Main/Adv, NEET, CBSE/NCERT packs), study planner, customizable dashboard, question bank + bulk import, CBT mock engine + JEE rules, mistake notebook, FSRS flashcards, core real-data analytics, core Focus Shield (modes + analytics + platform-honest blocking adapters), Settings center, `Ctrl+K` command center, accessibility baseline. | Phases 1–5 |
| **Advanced** | Synadex Connect, Snotee decoupled integration, BYOC sync + conflict resolution (WebDAV/Nextcloud/Local folder + OAuth providers where configured), optional AI assistant (local + user API key) & logic-building mode, permission-based resource discovery, full study library (PDF/media/FTS), enhanced 2D/optional 3D knowledge graph, formula intelligence, examination calendar, study reflection, smart continuation, personal workspaces, notifications, goals/habits. | Phases 6–8, early Phase 9 |
| **Future** | Interactive physics/math/chem/bio simulations, coding practice workspace, `WHEN → IF → THEN` personal automation engine, BYOC-based shared workspaces & collaboration, controlled plugin/extension system, public showcase website with interactive 3D hero & demos, full multi-OS installer release pipeline (Windows/macOS/Linux/Android/iOS). | Phase 9–11 |

> Note: Feature tiers govern **implementation order**, NOT whether a requirement exists. All three tiers remain part of the authoritative roadmap.

---

## 4. Supported Examinations (Extensible Template Engine)

Synadex MUST NOT hardcode around JEE or any single exam. It ships with a schema-driven **Examination Template Engine** supporting JSON/pack definitions (`exam-packs/`):

- **School Education:** CBSE Classes 6–12, ICSE & ISC, State Boards, NCERT-based learning, School Olympiads, Foundation courses.
- **Engineering:** JEE Main, JEE Advanced, State Engineering entrances, Polytechnic entrances, BITSAT, other engineering entrances.
- **Medical:** NEET UG, NEET PG, other medical entrances.
- **Government Examinations:** UPSC, SSC, Banking, Railway, State PSC, BPSC, UPPSC, Defence, NDA, CDS, AFCAT, Police recruitment, Teaching eligibility (CTET/TET), other government recruitment exams.
- **Higher Education:** GATE, CUET, UGC NET, University entrances, Scholarship exams.
- **Custom Examination Builder:** User-defined exam name, subjects, chapters, topics, syllabus tree, exam pattern/sections, marking scheme (positive, negative, partial, bonus, numerical tolerance), study schedule, target date, and target score.

**Exam Pack Integrity Rule:** Bundled or imported exam packs must carry `source`, `license`, `version`, and `verified` metadata. Never fabricate PYQs or label generated questions as real previous-year questions.

---

## 5. Core Functional Domains Summary

| # | Domain | Key Capabilities | Master Spec Ref |
|---|---|---|---|
| 1 | Onboarding & FTUE | 12-step skippable flow (welcome, language, exam, level, target date, daily hours, subjects, mode, dashboard, optional BYOC/Connect/Focus Shield), tooltips, guided tours, contextual help, sample workspace opt-in, quick-start templates, restart/reset tutorial, permission explanations. | §8 |
| 2 | About & Offline Manual | About (name, logo, version, build, developer, mission, license, GitHub, release notes, 3rd-party notices, privacy, terms, website, contact, diagnostics, update check). Searchable offline manual covering 20 required topics + contextual help deep links. | §9 |
| 3 | Customizable Dashboard | Add/remove/resize/reorder/drag-drop widgets, layout presets, restore defaults, hide advanced metrics, chart type & time range selectors, pinning. 30 widget types, 11 chart types, 100% real-data formulas with explanations. | §10 |
| 4 | Intelligent Study Planner | Daily/weekly/monthly planner, roadmap, subject/chapter/topic plans, custom & recurring tasks, priorities, deadlines, time estimates, calendar sync, timetable generator, revision & break scheduling, backlog & approval-based auto-rescheduling, workload distribution, school/coaching timetable, holidays, 10 planning inputs, 8 one-tap actions. | §11 |
| 5 | Synadex Focus Shield | 10 modes (Pomodoro, Deep work, Custom, Stopwatch, Flowtime, Exam sim, Revision, Reading, Coding, Custom profiles), 7 blocking profiles, OS-honest distraction blocking (apps, sites, social, Shorts/Reels, schedules, limits, notifications, browser filter, optional grayscale, optional app lock w/ PIN/biometric/delay/emergency recovery), optional local filter-list ad filtering, 8 focus analytics metrics with non-shaming guidance. | §12 |
| 6 | Question Bank & Practice | 14 question types, 18 metadata fields, LaTeX/KaTeX & diagram support, 12 practice modes, bulk JSON/CSV/Markdown import with schema validation & preview. | §13 |
| 7 | Mock Examination Engine | Full/sectional/chapter/custom CBT tests, exam & section timers, palette, mark for review, clear, save & next, navigation, auto-submit, local autosave, crash recovery, resume, configurable marking (negative, partial, section rules, JEE Main & Advanced patterns), accessible test UI, 18 post-test metrics. No invented percentiles/ranks. | §14 |
| 8 | Mistake Notebook & Error Intelligence | Auto-capture incorrect/skipped flagged items, 10 error categories + manual override, handwritten solutions, screenshots, notes, concept links, retry, scheduled revision, repeat tracking, resolution flag, targeted practice generation, recurring error pattern intelligence. | §15 |
| 9 | Revision & Flashcards | FSRS spaced repetition, decks, tags, image/formula/diagram/cloze/Q&A/handwritten/audio cards, bulk import/export, reminders, daily queue, forgotten-card detection, retention analytics, note-to-draft-card review gate. | §16 |
| 10 | Knowledge Graph & Mastery | 11 node types, meaningful educational edges (prerequisite, defines, assesses, links), status views (mastered/weak/unstudied/prereq gaps/connected/next recommended), 2D interactive default, optional 3D on capable devices. | §17 |
| 11 | AI Learning Assistant | Optional; local (Ollama/WebLLM), user API key, compatible external providers, offline model option. Cost/privacy controls, 16 capabilities (English/Hindi/Hinglish), 10-step Logic-Building mode, 8 reasoning domains, verified vs generated labeling. | §18 |
| 12 | Resource Discovery | 12 legal public resource categories, 5 permission modes, 7 user controls, robots/ToS/copyright/rate-limit compliance, source URL + attribution + license + timestamp storage, approval-before-import gate. | §19 |
| 13 | Study Library | 12 content types, folders, tags, collections, search, filters, favorites, recents, continue reading, reading progress, metadata, duplicate detection, offline access, storage manager, preview, FTS, exam/chapter/topic links. | §20 |
| 14 | Snotee Integration | Optional decoupled app protocol (not hard DB coupling), 13 workflows (open, create from Q, annotate PYQs, handwriting, stylus, PDF, formulas, diagrams, topic notebooks, return annotated, shared workspace, doc refs, offline sync). Built-in notes + freehand fallback. | §21 |
| 15 | Synadex Connect | Central integration hub, 8-step consent-based one-click setup (when OS detection permits), manual fallback, nonintrusive suggestion prompts (`Connect / Later / Don't suggest again`), 9 status/control features. | §22 |
| 16 | BYOC Sync | Google Drive, Dropbox, OneDrive, Nextcloud, WebDAV, local folder, user server. 7-step guided UI setup (no CLI), offline-first queue, incremental sync, retries, conflict detection/resolution (never silent overwrite), version history where feasible, integrity checks, migration. | §23 |
| 17 | Global Search & Command Center | `Ctrl+K` / `Cmd+K` palette + mobile quick actions across 12 entity types and 9+ quick commands with full keyboard navigation. | §24 |
| 18 | Learning Analytics | 17 real-data metrics with documented formulas, date/subject/exam filters, period comparisons, custom reports, PDF/CSV/JSON export, printable views. | §25 |
| 19 | Goals & Habits | 11 goal types, habit tracker, consistency calendar, milestones, streaks, recovery days, reminders, reflection journal, weekly review. Non-manipulative; streaks/rewards disableable. | §26 |
| 20 | Personal Automation | Transparent `WHEN → IF → THEN` rule builder, 9 starter examples, enable/disable/edit/test/history/revoke/kill-switch. No hidden automation. | §27 |
| 21 | Shared Workspaces | Optional BYOC/user-controlled sharing (plans, Q-sets, flashcards, groups, notes, collections, challenges, goals, teacher assignments, peer learning, exportable packages). Explicit permissions. | §28 |
| 22 | Notifications & Reminders | 12 categories, quiet hours, frequency caps, snooze, per-type toggle, daily digest, DND. No spamming. | §29 |
| 23 | Performance & Low-End Opt. | Budget Android/older laptop/tablet/iGPU/slow-net/low-storage optimization (18 techniques) + 11 benchmark metrics + low-resource, battery-saver, data-saver, low-storage, reduced-motion modes. | §30 |
| 24 | Privacy & Data Management | Optional encryption, secure credential storage, full export, granular & full delete, backup verification, restore preview, retention rules, permission manager, opt-in diagnostics only. | §31 |
| 25 | Settings Center | 18 searchable categories, sensible defaults, progressive disclosure. | §32 |
| 26 | Accessibility | WCAG 2.2 AA target: screen readers, keyboard nav, focus rings, high contrast, text scaling, reduced motion, accessible colors, touch targets, non-color status, responsive, left-handed stylus. | §33 |
| 27 | Showcase Website | Separate Vercel-deployable public site: interactive 3D hero (with mobile/low-power fallback), 18 pages, 11 interactive demos, SEO suite, zero fabricated stats/testimonials. | §34 |
| 28 | Additional Intelligent Features | Formula intelligence (8), Interactive simulations (9), Coding practice workspace (10), Exam calendar (7), Study reflection (4), Smart continuation (7), Personal workspaces (5). | §35 |
| 29 | Plugin & Extension System | 9 extension types, manifest/version/permissions/compatibility/toggle/attribution/resource limits, sandboxed data access. | §36 |

---

## 6. Localization & Languages

- Primary UI: English (`en`), with Hindi (`hi`) and Hinglish (`hi-Latn`) support via i18n message catalogs (no hardcoded UI strings in feature modules once i18n layer lands in Phase 1).
- AI explanations explicitly support English, Hindi, and Hinglish.
- Typography must include clean Devanagari glyph coverage with zero layout overflow.

---

## 7. Final Production Acceptance Criteria

Per `SYNADEX_MASTER.md` §41 and `AGENT_RULES.md` §14, Synadex reaches production readiness only when all 20 final criteria are verified with evidence: functional app, minimalist consistent UI, offline core, portable data, dashboard customization, working exam engines, real-data analytics, platform-honest Focus Shield, functional BYOC, supported Snotee integration, working onboarding, complete manual, complete About section, tested accessibility, measured performance, verified backup restore, zero critical bugs, deployed/verified showcase site, built installers for supported platforms, and documentation matching actual behavior.
