# Synadex — Storage & Schema Migration Guide

## Single-Active-Engine Policy
Synadex runs **exactly one** active storage engine per browser profile — never dual-write:
1. **Primary:** `@sqlite.org/sqlite-wasm` inside a dedicated Web Worker using `opfs-sahpool` VFS.
2. **Fallback:** `Dexie` (IndexedDB) when OPFS is unavailable.

Engine selection is recorded explicitly in `localStorage` (`synadex.storage.active_engine`). Switching engines requires exporting a verified backup and running explicit migration — never silent swapping.

## Schema v1 → v2 (`entity_records`)
- Schema v2 introduced the indexed `entity_records` collection table across **both** SQLite WASM and Dexie (covering tasks, exams, goals, habits, questions, attempts, mistakes, flashcards, formulas, notes, library_books, focus_sessions, automations, automation_meta, coding_progress, plugins, admin_broadcasts, admin_auth_config, crawler staging).
- Forward migrations preserve existing rows and back up settings/workspaces atomically before applying changes.

## Safe Recovery Steps
1. Open **Settings → Data & Backup → Export Backup** (enable passphrase encryption for sensitive notes).
2. Switch engine or clear corrupted cache only after verifying the exported `.synadex-backup.json` SHA-256 checksum.
3. Import via **Restore Preview** to compare exact current vs incoming record counts before confirming merge or replace.
