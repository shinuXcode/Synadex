# Synadex — System Architecture & Technical Design (v0.2)

> **Status:** Phase 0 Re-Audit — Web-first core stack (`React + TypeScript + Vite`) confirmed. Native desktop & mobile packaging **explicitly deferred** until the web foundation is stable (Phase 11A/11B). No application code exists yet.
> **Authoritative Sources:** `docs/SYNADEX_MASTER.md` (§5, §6, §30, §31, §36, §39) · `docs/AGENT_RULES.md` (§2, §3, §6, §9)

---

## 1. Repository & Environment Audit (Phase 0)

| Item | Status | Finding |
|---|---|---|
| `/home/sadab/Desktop/Synadex/` | Greenfield | Only `docs/` existed initially (`SYNADEX_MASTER.md`, `AGENT_RULES.md`). Zero source files or `package.json`. |
| Git repository | Not initialized | `fatal: not a git repository`. Needs approval before `git init`. |
| Node.js / npm / Python | Installed | `Node v24.24.0`, `npm 11.21.3`, `Python 3.12.3`. Ready for Web/PWA Phases 1–10. |
| `pnpm` / `bun` | Not installed | Optional; `npm workspaces` works out of the box with zero extra install. |
| `rustc` / `cargo` | Not installed | **Deferred** — only needed in **Phase 11A** (Tauri v2 desktop packaging). |
| `java` / `adb` / `ANDROID_HOME` | Not installed / unset | **Deferred** — only needed in **Phase 11B** (Capacitor + Android packaging). |

---

## 2. Architecture Decision Records (ADRs)

### ADR-001: Modular Monolith via npm Workspaces
- **Decision:** Single monorepo using `npm workspaces` (`apps/*`, `packages/*`), 22 typed, lazy-loaded, disableable feature modules under a central `ModuleRegistry`.
- **Why:** Zero premature microservices; zero extra package-manager installation needed; strict ESLint/TS boundary enforcement prevents coupling.

### ADR-002: Web-First Core Stack — React + TypeScript + Vite + Tailwind CSS + PWA
- **Decision:** `React` + strict `TypeScript` + `Vite` + `Tailwind CSS` (bound to CSS custom properties) + `vite-plugin-pwa`.
- **Why:** Smallest low-end runtime overhead, fast HMR, deterministic code splitting (`React.lazy` + Rollup manual chunks), 100% zero-cost MIT/Apache-2.0, works offline immediately across all OS browsers.
- **Native Packaging Deferred:** No Rust/Tauri or Capacitor/Android scaffolding is added during Phases 1–10. Native shells wrap the proven, stable `apps/web` production build later in **Phase 11A (Desktop: Tauri v2)** and **Phase 11B (Mobile: Capacitor + Kotlin/Swift)**.

### ADR-003: SQLite WASM vs Dexie Storage Strategy & Single Source of Truth

> **Core Invariant: NEVER dual-write. Every device/browser origin has exactly ONE active runtime source of truth.**

#### Source-of-Truth Hierarchy
1. **Logical & Portable Source of Truth (Cross-Engine / Cross-Device):** The versioned relational schema contract in `packages/database/schema` and the checksum-verified `.synadex-backup.json` portable archive format. This guarantees lossless migration between Web engines and future native SQLite (Tauri/Capacitor).
2. **Primary Web Runtime Source of Truth:** **`@sqlite.org/sqlite-wasm`** backed by the Origin Private File System (**OPFS**):
   - Uses **`opfs-sahpool` VFS** by default (works **without** requiring `COOP`/`COEP` HTTP headers — avoiding breakage of OAuth popups, external links, or static hosts).
   - **Why primary:** Real SQL joins, composite indexes, transactions, FTS5 full-text search, predictable memory profile on 10k+ questions, and **1:1 SQL/migration parity** with future native SQLite in Phase 11A/11B.
   - **Known constraint:** `opfs-sahpool` allows a single active tab handle at a time. Synadex coordinates access via the **Web Locks API** (or BroadcastChannel read-only handoff notice if a second tab opens).
3. **Fallback Web Runtime Source of Truth:** **`Dexie.js` (IndexedDB)**:
   - Selected *only* if OPFS/WASM initialization fails or is unsupported (e.g., private browsing modes, older WebViews, disabled WASM, missing `opfs-sahpool` support).
   - Implements the **exact same `DatabaseAdapter` repository interface** (zero business-logic divergence).
   - **Honest trade-offs:** Slower ad-hoc filtering/FTS on 10k+ questions (requires inverted token index store + Web Worker pagination) and higher OS eviction risk on low-storage mobile browsers (mitigated via persistent storage request `navigator.storage.persist()` + backup reminders).

#### Deterministic Selection & Locking Algorithm (No Dual-Write)
```mermaid
flowchart TD
  BOOT["App Boot"] --> LOCKED{"Active engine recorded\nin storage metadata?"}
  LOCKED -- "Yes: sqlite-wasm" --> OPEN_SQL["Open SQLite WASM (opfs-sahpool)\nvia Web Lock"]
  LOCKED -- "Yes: dexie" --> OPEN_IDB["Open Dexie (IndexedDB)"]
  LOCKED -- "No (First Launch)" --> PROBE{"WASM + opfs-sahpool\nprobe succeeds?"}
  PROBE -- "Yes" --> INIT_SQL["Lock engine = sqlite-wasm\nRun SQL migrations"]
  PROBE -- "No" --> INIT_IDB["Lock engine = dexie\nShow storage notice in Settings"]
  OPEN_SQL -- "Multi-tab lock held" --> READONLY["Prompt user: Focus active tab\n(never open concurrent writer!)"]
  OPEN_SQL -- "Unexpected OPFS failure" --> SAFE["Fail safe: Read/export recovery\nDo NOT silently create empty Dexie DB!"]
```
- **Critical Safety Rule:** If a returning user's locked engine is `sqlite-wasm` and OPFS temporarily fails, Synadex **never** silently creates a fresh empty Dexie database (which would look like data loss!). It shows a clear recovery screen.
- **Explicit Engine Migration Bridge:** Switching between `dexie` ↔ `sqlite-wasm` (or migrating from Web → Native SQLite in Phase 11A/11B) is always an **explicit atomic workflow**: export `.synadex-backup.json` → verify SHA-256 → import into target engine → verify row counts → flip locked engine pointer.

### ADR-004: Deferred Native Shells (Phase 11A & 11B)
- **Phase 11A — Desktop (`apps/desktop`):** Tauri v2 (Rust + OS WebView + `tauri-plugin-sql` native SQLite + OS Keychain/Credential Manager). Rejected Electron due to ~150–300 MB+ idle RAM and large installers.
- **Phase 11B — Mobile (`apps/mobile`):** Capacitor + native Kotlin/Swift plugins (`@capacitor-community/sqlite`, WorkManager, Keystore, optional Focus Shield permissions). Chosen over Tauri v2 Mobile because Android Focus Shield APIs (`UsageStatsManager`, `NotificationListenerService`, BiometricPrompt) are far more mature on Capacitor.

### ADR-005: State, Validation, Notes & Encryption
- **State & Validation:** `zustand` (tiny UI store), repository reactive queries, `zod` strict validation on every boundary.
- **Built-in Notes Fallback:** Markdown + `KaTeX` (MIT) + `perfect-freehand` (MIT) ink layer; optional lazy `@excalidraw/excalidraw` (MIT). **`tldraw` is rejected** (paid commercial production license required).
- **Optional Encryption:** Standard Web Crypto API (`PBKDF2` + `AES-GCM-256`) for encrypted backup archives and optional BYOC payload encryption. Zero custom crypto.

---

## 3. High-Level System Architecture Diagram

```mermaid
flowchart TB
  subgraph WebNow["Core Web Foundation (Phases 1–10)"]
    WEB["apps/web (React + TS + Vite + PWA)"]
    SHOW["apps/showcase (Public Site, Vercel — P10)"]
  end

  subgraph NativeLater["Deferred Native Packaging (Phase 11A / 11B)"]
    DESK["apps/desktop (Tauri v2 — P11A)"]
    MOB["apps/mobile (Capacitor — P11B)"]
  end

  subgraph UI["Presentation & Shell"]
    DS["packages/ui (Design System + Layouts + A11y)"]
    MODREG["ModuleRegistry (22 Modules, Lazy + Toggleable)"]
  end

  subgraph Domain["Pure TypeScript Feature Packages"]
    CORE["core (Settings, Onboarding, Search, Privacy, Notify, Workspaces, Auto, Plugins)"]
    EXAM["exam-engine (Templates, Q-Bank, CBT, Mistakes, FSRS, Formulas)"]
    PLAN["planner (Planner, Scheduler, Backlog, Goals, Habits, Exam Cal)"]
    ANAL["analytics (Metrics, Formulas, Reports, KG)"]
    FOCUS["focus (Timers, Profiles, Lock, Analytics, Reflection)"]
    SIM["simulations & coding-lab (P9)"]
  end

  subgraph Infra["Adapters & Local Storage"]
    DB["packages/database (Repository Contract + Migrations)"]
    SQLW["SQLite WASM + OPFS (Primary Web SOT)"]
    DEX["Dexie / IndexedDB (Fallback Web SOT)"]
    NSQL["Native SQLite (P11A / P11B SOT)"]
    SYNC["packages/sync (Backup, Crypto, Queue, Conflicts, BYOC)"]
    INT["packages/integrations (Connect, ExternalNotesBridge, AI, Discovery, ICS)"]
    PLAT["PlatformAdapter (Capability-gated OS hooks)"]
  end

  WEB --> DS
  DESK -. "wraps stable build (P11A)" .-> WEB
  MOB -. "wraps stable build (P11B)" .-> WEB
  DS --> MODREG --> CORE & EXAM & PLAN & ANAL & FOCUS & SIM
  CORE & EXAM & PLAN & ANAL & FOCUS --> DB
  DB --> SQLW
  DB -. "fallback only if OPFS unavailable" .-> DEX
  DB -. "P11A/B" .-> NSQL
  DB --> SYNC
  CORE & PLAN & FOCUS --> PLAT
  CORE --> INT
```

---

## 4. Package Dependency Map

```mermaid
flowchart LR
  shared["@synadex/shared\n(types, i18n, zod, utils)"]
  database["@synadex/database\n(schema, migrations, repos)"]
  core["@synadex/core\n(modules, settings, privacy, search, notify, onboarding, plugins, auto)"]
  ui["@synadex/ui\n(tokens, components, charts, states, layout)"]
  exam["@synadex/exam-engine\n(templates, qbank, cbt, mistakes, fsrs, formulas)"]
  planner["@synadex/planner\n(schedule, backlog, goals, habits, calendar)"]
  analytics["@synadex/analytics\n(metrics, formulas, reports, kg)"]
  focus["@synadex/focus\n(timers, profiles, lock, reflection, adapters)"]
  sync["@synadex/sync\n(backup, crypto, queue, conflicts, byoc)"]
  integrations["@synadex/integrations\n(connect, notes-bridge, ai, discovery, calendar)"]
  web["apps/web"]

  shared --> database & core & ui & exam & planner & analytics & focus & sync & integrations
  database --> core & exam & planner & analytics & focus & sync
  core --> exam & planner & analytics & focus & integrations & sync
  exam --> analytics & planner
  focus --> analytics
  ui --> web
  core & exam & planner & analytics & focus & sync & integrations --> web
```

**Strict Dependency Rules:**
1. `@synadex/shared` imports zero internal packages and zero UI frameworks.
2. Domain packages contain **pure TypeScript logic** — no React, no direct `window`/`indexedDB`/`localStorage`.
3. All persistence goes through `@synadex/database` repository interfaces.
4. No circular imports (enforced by ESLint + TypeScript project references).

---

## 5. Planned Monorepo Layout (Phase 1 vs Later)

```text
Synadex/
├── apps/
│   ├── web/                  # Phase 1: Primary React + TS + Vite + PWA app
│   ├── showcase/             # Phase 10: Public Vercel showcase site
│   ├── desktop/              # Phase 11A (Deferred): Tauri v2 wrapper
│   └── mobile/               # Phase 11B (Deferred): Capacitor Android/iOS wrapper
├── packages/
│   ├── shared/               # Phase 1
│   ├── database/             # Phase 1
│   ├── core/                 # Phase 1
│   ├── ui/                   # Phase 1
│   ├── sync/                 # Phase 1 (backup/crypto core); Phase 6 (BYOC/queue/conflicts)
│   ├── exam-engine/          # Phase 2 (templates/custom); Phase 3 (Q-bank/CBT/mistakes); Phase 4 (FSRS/formulas)
│   ├── planner/              # Phase 2 (planner/goals/habits); Phase 8 (exam calendar)
│   ├── analytics/            # Phase 2 (core formula registry); Phase 4 (full metrics/reports/KG)
│   ├── focus/                # Phase 5 (timers/profiles/lock/analytics/reflection)
│   ├── integrations/         # Phase 6 (Connect/notes-bridge/ICS); Phase 7 (AI/Logic); Phase 8 (Discovery)
│   ├── simulations/          # Phase 9
│   └── coding-lab/           # Phase 9
├── exam-packs/               # Phase 2 (starter 4) + Phase 8 (expanded packs)
├── plugins/                  # Phase 9
├── tests/                    # Phase 1+ (unit, integration, Playwright E2E, offline)
├── docs/                     # Authoritative docs
├── assets/                   # Phase 1 brand assets
├── scripts/                  # Phase 1+ (bundle check, pack validator, license audit, bench)
└── OPEN_SOURCE_NOTICES.md
```

---

## 6. Module Registry (22 Modules) & Database Overview

All 22 modules from `SYNADEX_MASTER.md` §5 register a `ModuleManifest` (`id`, `nameKey`, `category`, `version`, `required`, `dependencies`, `defaultEnabled`, `estimatedMemoryTier`, `platformSupport`, `load`). Disabling a non-required module skips downloading its JS chunk and unloads its nav/routes/widgets/timers.

**Core SQL Schema Groups** (all mutable rows carry `id`, `created_at`, `updated_at`, `deleted_at`, `revision`, `device_id`):
- **System:** `schema_migrations`, `storage_meta`, `app_settings`, `module_states`, `workspaces`, `continuation_state`, `audit_log`
- **Exams:** `exams`, `subjects`, `chapters`, `topics`, `subtopics`, `topic_prerequisites`, `exam_calendar_events`
- **Planner/Goals:** `study_plans`, `tasks`, `timetable_blocks`, `holidays`, `goals`, `habits`, `habit_logs`, `reflections`
- **Practice/CBT:** `questions`, `question_tags`, `mock_tests`, `mock_test_sections`, `mock_test_questions`, `test_attempts`, `attempt_responses`, `mistakes`
- **Revision/Formulas:** `flashcard_decks`, `flashcards`, `fsrs_reviews`, `formulas`, `formula_sheets`
- **Library/Notes/KG:** `library_items`, `library_folders`, `library_tags`, `notes`, `note_attachments`, `knowledge_edges` (+ FTS5 on SQLite; inverted token store on Dexie fallback)
- **Focus:** `focus_profiles`, `focus_sessions`, `focus_interruptions`, `distraction_rules`, `app_lock_config`
- **Dashboard/Analytics:** `dashboard_layouts`, `dashboard_widgets`, `saved_reports`, `metric_snapshots`
- **Sync/Connect/Privacy/Auto/Plugins:** `sync_providers`, `sync_queue`, `sync_conflicts`, `sync_versions`, `integrations`, `integration_dismissals`, `consent_records`, `notifications`, `automation_rules`, `automation_runs`, `discovered_sources`, `discovered_items`, `plugins`

**Migrations:** Numbered forward-only transactional migrations with automatic pre-migration local backup snapshot.

---

## 7. Architecture Risks & Mitigations

| Risk | Severity | Impact | Mitigation |
|---|---|---|---|
| **OPFS single-tab lock (`opfs-sahpool`)** | High | Second browser tab fails to open SQLite writer | Coordinate via Web Locks API + clear "Already open in another tab — Focus Tab" screen; never corrupt or fall back to empty Dexie |
| **COOP/COEP header conflicts** | Medium | Standard OPFS (`SharedArrayBuffer`) breaks OAuth popups & static hosts | Use `opfs-sahpool` VFS (no COOP/COEP required) as primary; reserve COOP/COEP only as optional future optimization |
| **Dexie fallback performance on 10k+ Qs** | Medium | Slower search/filtering vs SQLite FTS5 | Paginate in Web Worker, index compound keys, surface honest "Lite Storage Mode" badge in Settings |
| **Browser storage eviction (Safari / low-storage Android)** | High | OS may reclaim WebView/browser data under pressure | Request `navigator.storage.persist()`, proactive backup reminders, move to native SQLite in Phase 11B |
| **Bundle bloat from rich libs (PDF.js, KaTeX, Cytoscape, Excalidraw, Three.js)** | High | Slow startup on budget phones & old laptops | Strict `React.lazy` per module + `< 200 KB` gzip shell CI gate |
| **Unverified Snotee repo (`shinuXcode/Snote`)** | Medium | Cannot design live IPC binding yet | Generic `ExternalNotesBridge` interface + full built-in fallback; zero invented Snotee APIs |
| **Cross-platform parity gap (Focus Shield / Connect)** | High | Users expect OS blocking on browsers | Explicit per-platform capability table & honest in-app limitation banners |
| **Large scope creep (73 atomic reqs across 12 phases)** | High | Risk of half-built mocks | Strict single-phase approval gate + real persistence + E2E per phase |
| **Backup/sync conflict data loss** | Critical | Silent overwrite destroys student progress | SHA-256 checksums, Restore Preview, mandatory `sync_conflicts` UI (never silent overwrite) |

---

## 8. Performance Budgets & Adaptive Modes

- Core shell initial JS target: **`< 200 KB` gzip** (enforced in Phase 1 build script).
- Virtualize any list `> 50` rows (`@tanstack/react-virtual`).
- Web Workers for bulk import parsing, backup encryption/compression, PDF rendering, and large analytics/search indexing.
- Built-in adaptive flags in Settings → Performance: `Low-Resource Mode`, `Battery Saver`, `Data Saver`, `Low-Storage Mode`, `Reduced Motion`, `Disable 3D`.
