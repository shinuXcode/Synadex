# Synadex — Database Schema (v2)

Single logical schema shared across **SQLite WASM (`opfs-sahpool` Web Worker)** and **Dexie (IndexedDB fallback)**. Never dual-write; only one engine is locked per origin in `localStorage['synadex.storage.active_engine']`.

## Migration `0001_initial_core`
- `schema_migrations(version PK, name, applied_at)`
- `storage_meta(key PK, value, updated_at)`
- `app_settings(id PK, key UNIQUE, value_json, created_at, updated_at, deleted_at, revision, device_id)`
- `module_states(id PK, module_id UNIQUE, enabled, created_at, updated_at, deleted_at, revision, device_id)`
- `workspaces(id PK, name, kind, is_active, created_at, updated_at, deleted_at, revision, device_id)`
- `notifications(id PK, category, title, body, read_at, snoozed_until, dismissed, created_at, updated_at, deleted_at, revision, device_id)`

## Migration `0002_domain_collections`
- `entity_records(collection, id, workspace_id, data_json, created_at, updated_at, deleted_at, revision, device_id, PRIMARY KEY(collection, id))`
- Index: `idx_entity_collection_ws(collection, workspace_id, deleted_at, updated_at DESC)` (Dexie compound index: `[collection+workspace_id]`)
- Collections stored: `exams`, `tasks`, `goals`, `habits`, `bookmarks`, `dashboard_layouts`, `questions`, `cbt_active`, `attempts`, `mistakes`, `flashcards`, `formulas`, `focus_sessions`, `reflections`, `app_lock`, `notes`, `drawings`, `sync_config`, `ai_drafts`, `discovery_items`, `exam_calendar`, `automations`.

All tables participate in SHA-256 verified backups, optional AES-GCM-256 encryption, and atomic SQLite ↔ Dexie engine migration.
