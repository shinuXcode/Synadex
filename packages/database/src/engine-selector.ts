import type { StorageEngineId } from '@synadex/shared';
import { DexieAdapter } from './dexie-adapter';
import { SQLiteWasmAdapter } from './sqlite-wasm-adapter';
import {
  StorageLockedByAnotherTabError,
  StorageRecoveryError,
  type DatabaseAdapter,
  type EngineMigrationResult,
  type StorageInitResult
} from './types';

export const ENGINE_LOCK_KEY = 'synadex.storage.active_engine';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface StorageInitOptions {
  kv?: KeyValueStore;
  openSqlite?: () => Promise<DatabaseAdapter>;
  openDexie?: () => Promise<DatabaseAdapter>;
  canTrySqlite?: () => boolean;
}

function defaultKv(): KeyValueStore {
  if (typeof localStorage !== 'undefined') return localStorage;
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    }
  };
}

function defaultCanTrySqlite(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function' &&
    typeof Worker !== 'undefined' &&
    typeof WebAssembly !== 'undefined'
  );
}

/**
 * Deterministic Single-Source-of-Truth engine initializer (ADR-003).
 * Invariant: NEVER dual-write. Once an engine is locked on first launch,
 * reopening ALWAYS targets that engine and fails safely rather than
 * silently spinning up an empty fallback database.
 */
export async function initializeStorage(opts: StorageInitOptions = {}): Promise<StorageInitResult> {
  const kv = opts.kv ?? defaultKv();
  const openSqlite = opts.openSqlite ?? (() => SQLiteWasmAdapter.openOpfs());
  const openDexie = opts.openDexie ?? (() => DexieAdapter.open());
  const canTrySqlite = opts.canTrySqlite ?? defaultCanTrySqlite;

  const locked = kv.getItem(ENGINE_LOCK_KEY) as StorageEngineId | null;

  if (locked === 'sqlite-wasm') {
    try {
      const adapter = await openSqlite();
      return { adapter, engine: 'sqlite-wasm', isFirstLaunch: false, fallbackReason: null };
    } catch (err) {
      if (err instanceof StorageLockedByAnotherTabError) throw err;
      throw new StorageRecoveryError('sqlite-wasm', err instanceof Error ? err.message : String(err));
    }
  }

  if (locked === 'dexie') {
    try {
      const adapter = await openDexie();
      return { adapter, engine: 'dexie', isFirstLaunch: false, fallbackReason: null };
    } catch (err) {
      throw new StorageRecoveryError('dexie', err instanceof Error ? err.message : String(err));
    }
  }

  let fallbackReason: string | null = null;
  if (canTrySqlite()) {
    try {
      const adapter = await openSqlite();
      kv.setItem(ENGINE_LOCK_KEY, 'sqlite-wasm');
      return { adapter, engine: 'sqlite-wasm', isFirstLaunch: true, fallbackReason: null };
    } catch (err) {
      if (err instanceof StorageLockedByAnotherTabError) throw err;
      fallbackReason = err instanceof Error ? err.message : String(err);
    }
  } else {
    fallbackReason = 'OPFS, Web Worker, or WebAssembly is unavailable in this browser context.';
  }

  const adapter = await openDexie();
  kv.setItem(ENGINE_LOCK_KEY, 'dexie');
  return { adapter, engine: 'dexie', isFirstLaunch: true, fallbackReason };
}

/**
 * Explicit atomic engine migration bridge:
 * export -> import(replace) -> verify counts -> flip lock pointer.
 */
export async function migrateStorageEngine(
  source: DatabaseAdapter,
  target: DatabaseAdapter,
  kv: KeyValueStore = defaultKv()
): Promise<EngineMigrationResult> {
  const snapshot = await source.exportSnapshot();
  await target.importSnapshot(snapshot, 'replace');
  const verified = await target.exportSnapshot();

  const srcEnt = snapshot.entity_records?.length ?? 0;
  const dstEnt = verified.entity_records?.length ?? 0;
  const srcDocs = snapshot.documents?.length ?? 0;
  const dstDocs = verified.documents?.length ?? 0;
  const srcJobs = snapshot.processing_jobs?.length ?? 0;
  const dstJobs = verified.processing_jobs?.length ?? 0;

  const matches =
    verified.app_settings.length === snapshot.app_settings.length &&
    verified.module_states.length === snapshot.module_states.length &&
    verified.workspaces.length === snapshot.workspaces.length &&
    verified.notifications.length === snapshot.notifications.length &&
    dstEnt === srcEnt &&
    dstDocs === srcDocs &&
    dstJobs === srcJobs;

  if (!matches) {
    throw new Error('Engine migration verification failed: record counts did not match.');
  }

  kv.setItem(ENGINE_LOCK_KEY, target.engine);
  return {
    fromEngine: source.engine,
    toEngine: target.engine,
    verifiedCounts: {
      app_settings: verified.app_settings.length,
      module_states: verified.module_states.length,
      workspaces: verified.workspaces.length,
      notifications: verified.notifications.length,
      entity_records: dstEnt,
      documents: dstDocs,
      processing_jobs: dstJobs
    }
  };
}
