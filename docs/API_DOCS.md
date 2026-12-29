# Synadex — Internal Package API & Module Contracts

Synadex has **no mandatory cloud backend API**. All contracts are local TypeScript modules and portable JSON bundle formats.

## Subpath Exports (`@synadex/core`)
- `@synadex/core` — `MODULE_MANIFESTS`, `canToggleModule`, `SETTINGS_CATEGORIES`, `shouldDeliverNotification`, `parseQuestionsBulk`, `gradeQuestion`, `computePostTestMetrics`, `parseFilterListRules`, `traceBinarySearch`, `traceBubbleSort`, crawler utilities, `phase7` logic trainer & AI guardrails.
- `@synadex/core/packs` — `EXPANDED_EXAM_PACKS` (21), `EXPANDED_FORMULA_PACKS` (16).
- `@synadex/core/phase9` — 9 analytical simulations, `getFlowchartSteps`, `buildTruthTable`, `computeComplexityRows`, `STARTER_AUTOMATION_RULES` (9), `createSignedPack` / `verifyAndParsePack`, `validatePluginManifest` (`PLUGIN_TYPES` 9).
- `@synadex/core/admin` — `hashAdminPasscode` / `verifyAdminPasscode` (PBKDF2-SHA256), `createBroadcastItem`, `createAnnouncementFeed` / `verifyAnnouncementFeed`, `fetchRemoteAnnouncements` (Circuit Breaker + TTL cache), `buildDailyDigest`.
- `@synadex/core/job-queue` — `LocalJobQueue`, `sharedJobQueue` (concurrency cap, exponential backoff retry, cancel).

## Resilience & Backup (`@synadex/sync`)
- `buildRestorePreview`, `sha256Hex`, backup archive export/import & AES-GCM-256 encryption.
- `TtlCache<T>`, `CircuitBreaker`, `RateLimiter`, `isSafeFeedUrl`, `fetchWithFailover`.

## Portable File Formats
- **`.synadex-backup.json`** — Full database snapshot with SHA-256 + optional PBKDF2/AES-GCM-256 encryption.
- **`.synadex-pack.json`** — `format: "synadex-pack"`, `schemaVersion: 1`, 9 `packType` values, `permissionScope`, SHA-256, optional HMAC-SHA256.
- **`announcements.json`** — `format: "synadex-announcements"`, `schemaVersion: 1`, SHA-256, optional HMAC-SHA256, static zero-cost mirror feed.

## External Integrations
- **Snotee (`REQ-160`):** Generic `ExternalNotesBridge` interface only — zero invented Snotee endpoints.
- **Remote AI / Feeds:** Strictly HTTPS (or `http://localhost`), opt-in, RAM-only keys.
