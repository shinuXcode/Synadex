# Synadex — Phased Implementation Roadmap (v0.2)

> **Status:** Phase 0 Re-Audit — **Do NOT start Phase 1 yet.** Every phase requires explicit user approval before execution.
> **Core Strategy:** **Web-First (`React + TypeScript + Vite + PWA`)** for Phases 1–10. **Native desktop (`Tauri v2`) and mobile (`Capacitor`) packaging are explicitly deferred** until the web foundation is stable (Phase 11A / 11B).
> **Completeness Rule:** All original requirements — including advanced and future features — remain preserved in this roadmap.

---

## 1. Phase Dependency Graph

```mermaid
flowchart LR
  P0["P0: Research &\nArchitecture"] --> P1["P1: Web Core &\nDesign System"]
  P1 --> P2["P2: Study Workspace,\nExams & Planner"]
  P2 --> P3["P3: Question Bank,\nCBT & Mistakes"]
  P3 --> P4["P4: FSRS Revision,\nAnalytics & KG"]
  P1 --> P5["P5: Focus Shield\n(Web Core)"]
  P2 --> P5
  P1 --> P6["P6: Library, Notes,\nConnect, Snotee & BYOC"]
  P3 --> P6
  P4 --> P7["P7: Optional AI &\nLogic Mode"]
  P6 --> P7
  P2 --> P8["P8: Resource Discovery,\nExpanded Packs & Cal"]
  P6 --> P8
  P4 --> P9["P9: Advanced (Sims,\nCoding, Auto, Share, Plugins)"]
  P5 --> P9
  P6 --> P9
  P1 --> P10["P10: Showcase Website\n(Vercel)"]
  P4 --> P10
  P4 & P5 & P6 & P7 & P8 & P9 --> P11A["P11A: Desktop Packaging\n(Tauri v2)"]
  P4 & P5 & P6 & P7 & P8 & P9 --> P11B["P11B: Mobile Packaging\n(Capacitor + Kotlin/Swift)"]
  P10 & P11A & P11B --> P11C["P11C: Final QA, Benchmarks\n& Production Release"]
```

---

## 2. Phase Details & Estimated Scope

### Phase 0 — Research & Architecture _(Current — Awaiting Approval)_
- Audit, OSS verification, strict traceability (`REQ-001`–`REQ-273`), storage SOT ADR, non-fabricated Snotee boundary, design system, roadmap, manual blueprint. **Zero code.**

---

### Phase 1 — Web Core Application & Foundation _(MVP — Next Proposed Phase)_
- **Core Stack:** `React` + `TypeScript` + `Vite` + `Tailwind CSS` + `vite-plugin-pwa` + `npm workspaces`. **Zero native desktop/mobile packaging.**
- **Dependencies:** Phase 0 approval + decisions (license, `git init`, palette).
- **Estimated Scope (Small-to-Medium, 1 focused delivery cycle):**
  - **Repo & Tooling:** `git init` (if approved), `.gitignore`, root `package.json` workspaces, ESLint boundary rules, TS strict configs, Vitest + Playwright setup, GitHub Actions CI skeleton, root docs (`README.md`, `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `PRIVACY_POLICY.md`, `CHANGELOG.md`).
  - **Packages Created (5):** `packages/shared`, `packages/database`, `packages/core`, `packages/ui`, `packages/sync` (backup/crypto core only) + `apps/web`.
  - **Brand & Design System:** SVG logo/favicon/PWA icons, dark/light/high-contrast CSS tokens, typography + Devanagari font fallback, adaptive layouts (bottom nav mobile, sidebar desktop, left-handed flag), 5 standard UI states, WCAG 2.2 AA base, i18n (`en`, `hi`, `hi-Latn`).
  - **Module Registry:** All 22 module manifests (lazy-loaded & disableable for non-required modules) + adaptive performance flags (`Low-Resource`, `Battery`, `Data`, `Low-Storage`, `Reduced Motion`, `Disable 3D`).
  - **Storage Layer:** Unified `DatabaseAdapter` + migrations + **`@sqlite.org/sqlite-wasm` (`opfs-sahpool`) primary** + **`dexie` fallback** (locked single engine per origin, Web Lock tab coordination, zero dual-write, engine migration helper).
  - **Backup & Restore:** Verified SHA-256 `.synadex-backup.json` export, optional Web Crypto AES-GCM-256 encryption, Restore Preview, merge/replace, single-record delete & full local wipe.
  - **Core App Screens (6):** Onboarding shell (12 skippable steps), Searchable Settings (18 categories), About Synadex (15 items), Offline searchable User Manual viewer (20 anchor sections), `Ctrl+K` Command Center shell, In-app Notifications (quiet hours/caps/DND).
  - **Offline & Tests:** PWA precache, `< 200 KB` gzip shell check, `scripts/bench/` web baseline, unit tests (both SQLite WASM & Dexie adapters, crypto, i18n, module registry), Playwright tests (`E2E-01`, `E2E-11`, `E2E-13`, `E2E-14`, 6 viewports, `axe-core`).
- **Explicitly Excluded from P1:** Tauri v2, Capacitor, Android SDK, Exam engine, Planner, Question Bank, CBT, FSRS, Focus timers, BYOC cloud sync, AI, Showcase site.

---

### Phase 2 — Study Workspace, Exam Templates & Planner _(MVP)_
- **Dependencies:** P1.
- **Deliverables:** Schema-driven exam template engine, 4 verified starter syllabus packs (JEE Main, JEE Adv, NEET UG, CBSE 12 — zero fake PYQs), Custom Exam Builder (10 fields), Workspace isolation model, Smart Continuation (7 targets), Intelligent Study Planner (daily/weekly/monthly, roadmap, recurring tasks, timetable generator, breaks, backlog, school/coaching, holidays, approval-based auto-rescheduling w/ 10 inputs), Core Goals & Habits (11 types, disableable streaks), Customizable Dashboard (12 customization actions, core real-data widgets, formula tooltips, 8 one-tap quick actions), guided tours & opt-in sample workspace, lightweight library bookmarks/links.
- **Exit Gate:** `E2E-02`, `E2E-03` pass; zero hardcoded JEE assumptions; zero fake numbers.

---

### Phase 3 — Question Bank, CBT Mock Engine & Mistake Notebook _(MVP)_
- **Dependencies:** P2.
- **Deliverables:** 14 question types (`KaTeX` + diagrams), 18 metadata fields + mandatory attribution check, 12 practice modes, virtualized browsing (`10k+` Qs), Web Worker bulk importer (JSON/CSV/MD w/ validation, dup warning, preview), CBT mock engine (full/sectional/chapter/custom, timers, palette, mark/clear/save&next, auto-submit, crash recovery, resume, JEE Main/Adv marking rules, accessible keys), 18 post-test metrics (no invented percentile/rank), Mistake Notebook (auto-capture, 10 error categories + override, notes/screenshots, retry, schedule, repeat tracking, resolve, targeted sets, recurring patterns).
- **Exit Gate:** `E2E-04`, `E2E-05`, `E2E-06` pass; mid-test hard reload recovery verified; 10k-Q bench logged.

---

### Phase 4 — Revision (FSRS), Formula Intelligence, Analytics & 2D Knowledge Graph _(MVP)_
- **Dependencies:** P3.
- **Deliverables:** `ts-fsrs` spaced repetition, decks/tags/queue/reminders/forgotten-card detection/retention, card types (Q&A, cloze, formula, image, diagram, handwritten ink, optional audio), bulk JSON/CSV import/export, Formula Intelligence core (library, search, symbols, unit conversion, dimensional analysis, relationships, user sheets), Full Learning Analytics (17 documented metrics, filters, period comparison, CSV/JSON/printable PDF, all 11 chart types w/ accessible table fallback), interactive 2D Knowledge Graph (`cytoscape`, 11 node types, prereq gaps, recommended next topic), weekly review & reflection journal.
- **Exit Gate:** `E2E-07` passes; deterministic FSRS & formula tests pass.

---

### Phase 5 — Synadex Focus Shield (Web Core) _(MVP)_
- **Dependencies:** P1, P2.
- **Deliverables:** 10 timestamp-based focus modes, 7 blocking profiles (+ custom), optional post-session reflection (4 prompts), optional in-app lock (PBKDF2 PIN, delay, emergency recovery, essential allowlist), honest Web platform-limitation notices (no fake OS blocking!), local-only focus analytics (8 metrics + non-shaming recs), local notification scheduling.
- **Exit Gate:** `E2E-08` passes; emergency recovery verified; `0` false blocking claims.

---

### Phase 6 — Study Library, Notes Fallback, Synadex Connect, Snotee & BYOC _(Advanced)_
- **Dependencies:** P1, P3 (live Snotee binding additionally blocked on `shinuXcode/Snote` verification).
- **Deliverables:** Full 12-type Study Library (`pdfjs-dist` offline PDF, progress, folders/tags/collections, SHA-256 dedup, FTS search), Built-in notes fallback (Markdown + KaTeX + `perfect-freehand` + optional lazy Excalidraw), handwritten mistake attachments, Synadex Connect hub (8-step consent flow, `Connect/Later/Don't suggest again`, manual fallback, 9 controls), generic `ExternalNotesBridge` contract (zero invented Snotee APIs), BYOC 7-step UI + sync queue/incremental/retry/integrity/version history/conflict resolver (Local Folder, WebDAV, Nextcloud, Google Drive, Dropbox, OneDrive, custom server), Calendar ICS/CalDAV adapter.
- **Exit Gate:** `E2E-09` (fallback/mock), `E2E-10`, `E2E-12` pass; zero silent conflict overwrites.

---

### Phase 7 — Optional AI Learning Assistant & Logic-Building Mode _(Advanced)_
- **Dependencies:** P4, P6.
- **Deliverables:** Optional provider abstraction (Ollama local, WebGPU `@mlc-ai/web-llm` w/ model license modal, user API key, offline structured mode), explicit outbound consent & privacy controls, 16 AI capabilities (English/Hindi/Hinglish) w/ `AIGeneratedBadge`, 10-step Logic-Building trainer (8 domains), note-to-draft-flashcards w/ human review gate.
- **Exit Gate:** App 100% functional with AI off; consent gate verified; mock provider tests pass.

---

### Phase 8 — Resource Discovery, Expanded Exam Packs & Exam Calendar _(Advanced)_
- **Dependencies:** P2, P6.
- **Deliverables:** Legal public source registry (12 categories, robots/ToS/rate-limit/CORS-aware, attribution/license/hash, staging approval queue), 5 permission modes + 7 controls, expanded verified template packs (School, Engineering, Medical, Government, Higher Ed), expanded subject formula packs, Examination Calendar (official dates, registration, admit card, results, reminders, verification timestamps), Resource updates dashboard widget.
- **Exit Gate:** Disabled mode issues `0` fetches; approval gate enforced; zero unattributed dumps.

---

### Phase 9 — Advanced Ecosystem Features _(Future)_
- **Dependencies:** P4, P5, P6.
- **Deliverables:** Optional 3D Knowledge Graph (`three`, lazy, GPU-gated), Interactive Simulations (9 scientific/math domains), Modular Coding Practice Workspace (10 items, no unsafe `eval`), `WHEN → IF → THEN` Personal Automation (9 starters, dry-run, history, kill-switch), BYOC Shared Workspaces (11 items, `.synadex-pack`), Controlled Plugin System (9 types, manifest, permissions, resource limits), Optional local distraction/ad filter-list parser & browser extension guide.
- **Exit Gate:** Independent lazy-loading, disable toggles, and permission boundaries verified.

---

### Phase 10 — Public Showcase Website _(Future)_
- **Dependencies:** P1 visual identity, P4+ real screenshots/demos.
- **Deliverables:** Separate `apps/showcase` project deployable on Vercel (free tier), interactive 3D hero (w/ mobile/low-power static fallback), all 18 pages, 11 interactive demos, full SEO suite, zero fabricated stats/testimonials.
- **Exit Gate:** Lighthouse Perf/A11y/SEO ≥ 90 desktop; mobile fallback & live deploy verified.

---

### Phase 11 — Native Packaging, Final QA & Production Release _(Deferred Until Web Foundation Stable)_

#### Phase 11A — Native Desktop Packaging (`apps/desktop`)
- **Prerequisites:** Web foundation stable (P1–P9 passing); Rust (`rustc`/`cargo`) installed.
- **Deliverables:** Tauri v2 wrapper for Windows/macOS/Linux, native SQLite (`tauri-plugin-sql`), OS Keychain/Credential Manager adapter, optional consent-based process/hosts Focus Shield helpers, biometric fallback where available, CI builds (`.msi`/`.exe`, `.dmg`, `.AppImage`/`.deb`).

#### Phase 11B — Native Mobile Packaging (`apps/mobile`)
- **Prerequisites:** Web foundation stable (P1–P9 passing); JDK + Android SDK installed (macOS/Xcode for iOS).
- **Deliverables:** Capacitor wrapper for Android/iOS, native SQLite (`@capacitor-community/sqlite`), Android Keystore / iOS Keychain, WorkManager background sync, native Kotlin Focus Shield plugin (`UsageStats`, Overlay, DND, BiometricPrompt, disclosed Accessibility option, Emergency Recovery), iOS capability-gated stubs/Family Controls documentation, APK/AAB builds.

#### Phase 11C — Final QA, Benchmarks & v1.0 Release
- **Deliverables:** All 14 E2E journeys across Web + Desktop + Mobile, real-hardware benchmarks (all 11 metrics in §30), WCAG 2.2 AA audit + SR verification, migration stress tests, technical release docs (`INSTALLATION.md`, `DEVELOPMENT.md`, `API_DOCS.md`, `DATABASE_SCHEMA.md`, `MIGRATION_GUIDE.md`, `RELEASE_CHECKLIST.md`, `KNOWN_LIMITATIONS.md`), final 20/20 `SYNADEX_MASTER.md` §41 verification.

---

## 3. Risk Register & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| `shinuXcode/Snote` repo unavailable/private | High (observed) | Medium | Modular optional `ExternalNotesBridge` + built-in fallback; zero invented APIs |
| OPFS single-tab lock / COOP/COEP issues | Medium | High | `opfs-sahpool` VFS + Web Locks + clear active-tab notice + no dual-write |
| WebView storage eviction on low-storage Android | Medium | High | `storage.persist()` + backup reminders + native SQLite in P11B |
| Missing Rust/Android toolchains locally | High (observed) | Low (now) | Deferred to P11A/P11B; Web Phases 1–10 completely unblocked |
| OS Focus Shield restrictions (Browser/Play/iOS) | High | Medium | Honest capability matrix + explicit permission disclosures + guides |
| Browser CORS blocking resource discovery | High | Low | CORS feeds + manual URL/file import on Web |
| Bundle bloat on low-end devices | High | High | Strict lazy-loading + `< 200 KB` gzip shell CI gate |
| Copyright/licensing on PYQs & AI models | Medium | High | Mandatory `source`/`license` metadata; model license modal; no fake PYQs |
