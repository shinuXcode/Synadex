import { describe, expect, it } from 'vitest';
import {
  DexieAdapter,
  ENGINE_LOCK_KEY,
  initializeStorage,
  migrateStorageEngine,
  StorageLockedByAnotherTabError,
  StorageRecoveryError,
  type KeyValueStore
} from '@synadex/database';
import {
  buildRestorePreview,
  createBackupArchive,
  decryptBackupEnvelope,
  encryptBackupArchive,
  restoreBackupArchive,
  verifyBackupArchive
} from '@synadex/sync';
import { generateId, nowMs } from '@synadex/shared';

function memKv(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    }
  };
}

describe('DexieAdapter CRUD & persistence', () => {
  it('stores, updates, soft-deletes, wipes, and estimates records', async () => {
    const db = await DexieAdapter.open(`synadex_test_${generateId()}`);
    await db.setSetting('theme', JSON.stringify('light'));
    expect((await db.getSetting('theme'))?.value_json).toBe('"light"');
    await db.setSetting('theme', JSON.stringify('dark'));
    expect((await db.getSetting('theme'))?.revision).toBe(2);

    await db.setModuleState('focus-shield', false);
    expect((await db.getModuleStates())[0]?.enabled).toBe(false);

    const ws = await db.upsertWorkspace({
      id: generateId(),
      name: 'JEE Main',
      kind: 'jee',
      is_active: true,
      created_at: nowMs(),
      updated_at: nowMs(),
      deleted_at: null,
      device_id: db.deviceId
    });
    expect((await db.getWorkspaces()).some((w) => w.id === ws.id)).toBe(true);

    const notif = await db.upsertNotification({
      id: generateId(),
      category: 'backup',
      title: 'Backup reminder',
      body: 'Export weekly.',
      read_at: null,
      snoozed_until: null,
      dismissed: false,
      created_at: nowMs(),
      updated_at: nowMs(),
      deleted_at: null,
      device_id: db.deviceId
    });
    expect(await db.getNotifications()).toHaveLength(1);
    await db.deleteNotification(notif.id);
    expect(await db.getNotifications()).toHaveLength(0);

    const est = await db.estimateStorage();
    expect(est.recordCounts.app_settings).toBe(1);

    await db.deleteSetting('theme');
    expect(await db.getSetting('theme')).toBeNull();

    await db.wipeAllData();
    const after = await db.estimateStorage();
    expect(after.recordCounts.app_settings).toBe(0);
    expect(after.recordCounts.workspaces).toBe(0);
    await db.close();
  });
});

describe('Single-source-of-truth storage selector (ADR-003)', () => {
  it('locks sqlite-wasm on first launch when OPFS succeeds', async () => {
    const kv = memKv();
    const fakeSql = await DexieAdapter.open(`sql_mock_${generateId()}`);
    const res = await initializeStorage({
      kv,
      canTrySqlite: () => true,
      openSqlite: async () => fakeSql,
      openDexie: async () => {
        throw new Error('Should NOT dual-open Dexie!');
      }
    });
    expect(res.engine).toBe('sqlite-wasm');
    expect(res.isFirstLaunch).toBe(true);
    expect(kv.getItem(ENGINE_LOCK_KEY)).toBe('sqlite-wasm');
    await fakeSql.close();
  });

  it('locks dexie fallback on first launch when OPFS is unavailable', async () => {
    const kv = memKv();
    const res = await initializeStorage({
      kv,
      canTrySqlite: () => false,
      openDexie: () => DexieAdapter.open(`dexie_fb_${generateId()}`)
    });
    expect(res.engine).toBe('dexie');
    expect(res.fallbackReason).toBeTruthy();
    expect(kv.getItem(ENGINE_LOCK_KEY)).toBe('dexie');
    await res.adapter.close();
  });

  it('refuses silent empty Dexie fallback if locked sqlite-wasm fails', async () => {
    const kv = memKv();
    kv.setItem(ENGINE_LOCK_KEY, 'sqlite-wasm');
    await expect(
      initializeStorage({
        kv,
        openSqlite: async () => {
          throw new Error('OPFS permission denied');
        },
        openDexie: async () => {
          throw new Error('Dexie must never be opened here!');
        }
      })
    ).rejects.toBeInstanceOf(StorageRecoveryError);
  });

  it('propagates tab lock error without corrupting or switching engine', async () => {
    const kv = memKv();
    kv.setItem(ENGINE_LOCK_KEY, 'sqlite-wasm');
    await expect(
      initializeStorage({
        kv,
        openSqlite: async () => {
          throw new StorageLockedByAnotherTabError();
        }
      })
    ).rejects.toBeInstanceOf(StorageLockedByAnotherTabError);
  });

  it('migrates explicitly between engines with verified counts', async () => {
    const kv = memKv();
    const source = await DexieAdapter.open(`src_${generateId()}`);
    const target = await DexieAdapter.open(`dst_${generateId()}`);
    await source.setSetting('locale', JSON.stringify('hi'));
    await source.setModuleState('analytics', false);
    const result = await migrateStorageEngine(source, target, kv);
    expect(result.verifiedCounts.app_settings).toBe(1);
    expect(result.verifiedCounts.module_states).toBe(1);
    expect((await target.getSetting('locale'))?.value_json).toBe('"hi"');
    await source.close();
    await target.close();
  });
});

describe('Backup, SHA-256 verification, and AES-GCM-256 encryption', () => {
  it('round-trips backup, detects tampering, encrypts/decrypts, and previews restore', async () => {
    const db1 = await DexieAdapter.open(`bak1_${generateId()}`);
    await db1.setSetting('app.preferences', JSON.stringify({ theme: 'light', locale: 'hi-Latn' }));
    await db1.setModuleState('knowledge-graph', true);

    const archive = await createBackupArchive(db1);
    const verified = await verifyBackupArchive(archive);
    expect(verified.sha256).toBe(archive.sha256);

    // Tamper detection
    const tampered = { ...archive, data: { ...archive.data, app_settings: [] } };
    await expect(verifyBackupArchive(tampered)).rejects.toThrow(/SHA-256/i);

    // Encryption round-trip
    const encrypted = await encryptBackupArchive(archive, 'correct-horse-battery');
    await expect(decryptBackupEnvelope(encrypted, 'wrong-passphrase')).rejects.toThrow(/decrypt/i);
    const decrypted = await decryptBackupEnvelope(encrypted, 'correct-horse-battery');
    expect(decrypted.sha256).toBe(archive.sha256);

    // Restore into fresh DB
    const db2 = await DexieAdapter.open(`bak2_${generateId()}`);
    const preview = buildRestorePreview(decrypted, await db2.exportSnapshot(), db2.schemaVersion);
    expect(preview.checksumValid).toBe(true);
    expect(preview.currentCounts.app_settings).toBe(0);
    expect(preview.incomingCounts.app_settings).toBe(1);

    await restoreBackupArchive(db2, decrypted, 'replace');
    expect((await db2.getSetting('app.preferences'))?.value_json).toContain('hi-Latn');

    await db1.close();
    await db2.close();
  });
});
