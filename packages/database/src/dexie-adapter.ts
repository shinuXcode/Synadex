import Dexie, { type Table } from 'dexie';
import {
  createDeviceFingerprint,
  generateId,
  nowMs,
  type AppSettingRecord,
  type DatabaseSnapshot,
  type DocumentRecord,
  type EntityRecord,
  type ModuleStateRecord,
  type NotificationRecord,
  type ProcessingJobRecord,
  type ProcessingJobStatus,
  type StorageMetaRecord,
  type WorkspaceRecord
} from '@synadex/shared';
import { LATEST_SCHEMA_VERSION } from './schema';
import type { DatabaseAdapter, StorageEstimate } from './types';

class SynadexDexieDb extends Dexie {
  storage_meta!: Table<StorageMetaRecord, string>;
  app_settings!: Table<AppSettingRecord, string>;
  module_states!: Table<ModuleStateRecord, string>;
  workspaces!: Table<WorkspaceRecord, string>;
  notifications!: Table<NotificationRecord, string>;
  entity_records!: Table<EntityRecord, [string, string]>;
  documents!: Table<DocumentRecord, string>;
  processing_jobs!: Table<ProcessingJobRecord, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      storage_meta: 'key',
      app_settings: 'id, &key, updated_at, deleted_at',
      module_states: 'id, &module_id, updated_at, deleted_at',
      workspaces: 'id, kind, is_active, updated_at, deleted_at',
      notifications: 'id, category, created_at, dismissed, deleted_at'
    });
    this.version(2).stores({
      storage_meta: 'key',
      app_settings: 'id, &key, updated_at, deleted_at',
      module_states: 'id, &module_id, updated_at, deleted_at',
      workspaces: 'id, kind, is_active, updated_at, deleted_at',
      notifications: 'id, category, created_at, dismissed, deleted_at',
      entity_records: '[collection+id], [collection+workspace_id], collection, updated_at, deleted_at'
    });
    this.version(3).stores({
      storage_meta: 'key',
      app_settings: 'id, &key, updated_at, deleted_at',
      module_states: 'id, &module_id, updated_at, deleted_at',
      workspaces: 'id, kind, is_active, updated_at, deleted_at',
      notifications: 'id, category, created_at, dismissed, deleted_at',
      entity_records: '[collection+id], [collection+workspace_id], collection, updated_at, deleted_at',
      documents: 'id, sha256, workspace_id, [workspace_id+sha256], doc_kind, updated_at, deleted_at',
      processing_jobs: 'id, document_id, status, updated_at, deleted_at'
    });
  }
}

export class DexieAdapter implements DatabaseAdapter {
  readonly engine = 'dexie' as const;
  readonly schemaVersion = LATEST_SCHEMA_VERSION;
  private db: SynadexDexieDb;
  private _deviceId: string;

  private constructor(db: SynadexDexieDb, deviceId: string) {
    this.db = db;
    this._deviceId = deviceId;
  }

  get deviceId(): string {
    return this._deviceId;
  }

  static async open(dbName = 'synadex_db_dexie_v1'): Promise<DexieAdapter> {
    const db = new SynadexDexieDb(dbName);
    await db.open();
    const existingDevice = await db.storage_meta.get('device_id');
    let deviceId = existingDevice?.value;
    if (!deviceId) {
      deviceId = createDeviceFingerprint();
      await db.storage_meta.put({ key: 'device_id', value: deviceId, updated_at: nowMs() });
    }
    await db.storage_meta.put({
      key: 'schema_version',
      value: String(LATEST_SCHEMA_VERSION),
      updated_at: nowMs()
    });
    return new DexieAdapter(db, deviceId);
  }

  async close(): Promise<void> {
    this.db.close();
  }

  async getMeta(key: string): Promise<StorageMetaRecord | null> {
    return (await this.db.storage_meta.get(key)) ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.db.storage_meta.put({ key, value, updated_at: nowMs() });
  }

  async getSetting(key: string): Promise<AppSettingRecord | null> {
    const row = await this.db.app_settings.where('key').equals(key).first();
    if (!row || row.deleted_at !== null) return null;
    return row;
  }

  async getAllSettings(): Promise<AppSettingRecord[]> {
    const rows = await this.db.app_settings.toArray();
    return rows.filter((r) => r.deleted_at === null);
  }

  async setSetting(key: string, valueJson: string): Promise<AppSettingRecord> {
    const existing = await this.db.app_settings.where('key').equals(key).first();
    const ts = nowMs();
    const record: AppSettingRecord = existing
      ? {
          ...existing,
          value_json: valueJson,
          updated_at: ts,
          deleted_at: null,
          revision: existing.revision + 1,
          device_id: this._deviceId
        }
      : {
          id: generateId(),
          key,
          value_json: valueJson,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
          revision: 1,
          device_id: this._deviceId
        };
    await this.db.app_settings.put(record);
    return record;
  }

  async deleteSetting(key: string): Promise<void> {
    const existing = await this.db.app_settings.where('key').equals(key).first();
    if (!existing) return;
    await this.db.app_settings.put({
      ...existing,
      deleted_at: nowMs(),
      updated_at: nowMs(),
      revision: existing.revision + 1
    });
  }

  async getModuleStates(): Promise<ModuleStateRecord[]> {
    const rows = await this.db.module_states.toArray();
    return rows.filter((r) => r.deleted_at === null);
  }

  async setModuleState(moduleId: string, enabled: boolean): Promise<ModuleStateRecord> {
    const existing = await this.db.module_states.where('module_id').equals(moduleId).first();
    const ts = nowMs();
    const record: ModuleStateRecord = existing
      ? {
          ...existing,
          enabled,
          updated_at: ts,
          deleted_at: null,
          revision: existing.revision + 1,
          device_id: this._deviceId
        }
      : {
          id: generateId(),
          module_id: moduleId,
          enabled,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
          revision: 1,
          device_id: this._deviceId
        };
    await this.db.module_states.put(record);
    return record;
  }

  async getWorkspaces(): Promise<WorkspaceRecord[]> {
    const rows = await this.db.workspaces.toArray();
    return rows.filter((r) => r.deleted_at === null);
  }

  async upsertWorkspace(
    input: Omit<WorkspaceRecord, 'revision'> & { revision?: number }
  ): Promise<WorkspaceRecord> {
    const existing = await this.db.workspaces.get(input.id);
    const record: WorkspaceRecord = {
      ...input,
      revision: input.revision ?? (existing ? existing.revision + 1 : 1)
    };
    await this.db.workspaces.put(record);
    return record;
  }

  async getNotifications(includeDismissed = false): Promise<NotificationRecord[]> {
    const rows = await this.db.notifications.orderBy('created_at').reverse().toArray();
    return rows.filter((r) => r.deleted_at === null && (includeDismissed || !r.dismissed));
  }

  async upsertNotification(
    input: Omit<NotificationRecord, 'revision'> & { revision?: number }
  ): Promise<NotificationRecord> {
    const existing = await this.db.notifications.get(input.id);
    const record: NotificationRecord = {
      ...input,
      revision: input.revision ?? (existing ? existing.revision + 1 : 1)
    };
    await this.db.notifications.put(record);
    return record;
  }

  async deleteNotification(id: string): Promise<void> {
    await this.db.notifications.delete(id);
  }

  async listEntities(collection: string, workspaceId?: string): Promise<EntityRecord[]> {
    const rows = workspaceId
      ? await this.db.entity_records.where('[collection+workspace_id]').equals([collection, workspaceId]).toArray()
      : await this.db.entity_records.where('collection').equals(collection).toArray();
    return rows
      .filter((r) => r.deleted_at === null)
      .sort((a, b) => b.updated_at - a.updated_at);
  }

  async upsertEntity(
    collection: string,
    id: string,
    dataJson: string,
    workspaceId = 'default'
  ): Promise<EntityRecord> {
    const existing = await this.db.entity_records.get([collection, id]);
    const ts = nowMs();
    const record: EntityRecord = existing
      ? {
          ...existing,
          workspace_id: workspaceId,
          data_json: dataJson,
          updated_at: ts,
          deleted_at: null,
          revision: existing.revision + 1,
          device_id: this._deviceId
        }
      : {
          collection,
          id,
          workspace_id: workspaceId,
          data_json: dataJson,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
          revision: 1,
          device_id: this._deviceId
        };
    await this.db.entity_records.put(record);
    return record;
  }

  async deleteEntity(collection: string, id: string): Promise<void> {
    const existing = await this.db.entity_records.get([collection, id]);
    if (!existing) return;
    await this.db.entity_records.put({
      ...existing,
      deleted_at: nowMs(),
      updated_at: nowMs(),
      revision: existing.revision + 1
    });
  }

  async listDocuments(workspaceId?: string): Promise<DocumentRecord[]> {
    const rows = workspaceId
      ? await this.db.documents.where('workspace_id').equals(workspaceId).toArray()
      : await this.db.documents.toArray();
    return rows
      .filter((r) => r.deleted_at === null)
      .sort((a, b) => b.updated_at - a.updated_at);
  }

  async getDocument(id: string): Promise<DocumentRecord | null> {
    const row = await this.db.documents.get(id);
    if (!row || row.deleted_at !== null) return null;
    return row;
  }

  async findDocumentBySha256(sha256: string, workspaceId?: string): Promise<DocumentRecord | null> {
    const rows = workspaceId
      ? await this.db.documents.where('[workspace_id+sha256]').equals([workspaceId, sha256]).toArray()
      : await this.db.documents.where('sha256').equals(sha256).toArray();
    return rows.find((r) => r.deleted_at === null) ?? null;
  }

  async upsertDocument(
    input: Omit<DocumentRecord, 'revision'> & { revision?: number }
  ): Promise<DocumentRecord> {
    const existing = await this.db.documents.get(input.id);
    const record: DocumentRecord = {
      ...input,
      revision: input.revision ?? (existing ? existing.revision + 1 : 1)
    };
    await this.db.documents.put(record);
    return record;
  }

  async deleteDocument(id: string): Promise<void> {
    const existing = await this.db.documents.get(id);
    if (!existing) return;
    await this.db.documents.put({
      ...existing,
      deleted_at: nowMs(),
      updated_at: nowMs(),
      revision: existing.revision + 1
    });
  }

  async listProcessingJobs(status?: ProcessingJobStatus): Promise<ProcessingJobRecord[]> {
    const rows = status
      ? await this.db.processing_jobs.where('status').equals(status).toArray()
      : await this.db.processing_jobs.toArray();
    return rows
      .filter((r) => r.deleted_at === null)
      .sort((a, b) => b.updated_at - a.updated_at);
  }

  async upsertProcessingJob(
    input: Omit<ProcessingJobRecord, 'revision'> & { revision?: number }
  ): Promise<ProcessingJobRecord> {
    const existing = await this.db.processing_jobs.get(input.id);
    const record: ProcessingJobRecord = {
      ...input,
      revision: input.revision ?? (existing ? existing.revision + 1 : 1)
    };
    await this.db.processing_jobs.put(record);
    return record;
  }

  async deleteProcessingJob(id: string): Promise<void> {
    const existing = await this.db.processing_jobs.get(id);
    if (!existing) return;
    await this.db.processing_jobs.put({
      ...existing,
      deleted_at: nowMs(),
      updated_at: nowMs(),
      revision: existing.revision + 1
    });
  }

  async exportSnapshot(): Promise<DatabaseSnapshot> {
    const [app_settings, module_states, workspaces, notifications, entity_records, documents, processing_jobs] =
      await Promise.all([
        this.db.app_settings.toArray(),
        this.db.module_states.toArray(),
        this.db.workspaces.toArray(),
        this.db.notifications.toArray(),
        this.db.entity_records.toArray(),
        this.db.documents.toArray(),
        this.db.processing_jobs.toArray()
      ]);
    return {
      app_settings: app_settings.filter((r) => r.deleted_at === null),
      module_states: module_states.filter((r) => r.deleted_at === null),
      workspaces: workspaces.filter((r) => r.deleted_at === null),
      notifications: notifications.filter((r) => r.deleted_at === null),
      entity_records: entity_records.filter((r) => r.deleted_at === null),
      documents: documents.filter((r) => r.deleted_at === null),
      processing_jobs: processing_jobs.filter((r) => r.deleted_at === null)
    };
  }

  async importSnapshot(snapshot: DatabaseSnapshot, mode: 'merge' | 'replace'): Promise<void> {
    const entities = snapshot.entity_records ?? [];
    const docs = snapshot.documents ?? [];
    const jobs = snapshot.processing_jobs ?? [];
    await this.db.transaction(
      'rw',
      [
        this.db.app_settings,
        this.db.module_states,
        this.db.workspaces,
        this.db.notifications,
        this.db.entity_records,
        this.db.documents,
        this.db.processing_jobs
      ],
      async () => {
        if (mode === 'replace') {
          await Promise.all([
            this.db.app_settings.clear(),
            this.db.module_states.clear(),
            this.db.workspaces.clear(),
            this.db.notifications.clear(),
            this.db.entity_records.clear(),
            this.db.documents.clear(),
            this.db.processing_jobs.clear()
          ]);
        }

        if (mode === 'merge') {
          for (const row of snapshot.app_settings) {
            const existing = await this.db.app_settings.where('key').equals(row.key).first();
            if (!existing || row.updated_at >= existing.updated_at) {
              await this.db.app_settings.put(existing ? { ...row, id: existing.id } : row);
            }
          }
          for (const row of snapshot.module_states) {
            const existing = await this.db.module_states.where('module_id').equals(row.module_id).first();
            if (!existing || row.updated_at >= existing.updated_at) {
              await this.db.module_states.put(existing ? { ...row, id: existing.id } : row);
            }
          }
          for (const row of snapshot.workspaces) {
            const existing = await this.db.workspaces.get(row.id);
            if (!existing || row.updated_at >= existing.updated_at) {
              await this.db.workspaces.put(row);
            }
          }
          for (const row of snapshot.notifications) {
            const existing = await this.db.notifications.get(row.id);
            if (!existing || row.updated_at >= existing.updated_at) {
              await this.db.notifications.put(row);
            }
          }
          for (const row of entities) {
            const existing = await this.db.entity_records.get([row.collection, row.id]);
            if (!existing || row.updated_at >= existing.updated_at) {
              await this.db.entity_records.put(row);
            }
          }
          for (const row of docs) {
            const existing = await this.db.documents.get(row.id);
            if (!existing || row.updated_at >= existing.updated_at) {
              await this.db.documents.put(row);
            }
          }
          for (const row of jobs) {
            const existing = await this.db.processing_jobs.get(row.id);
            if (!existing || row.updated_at >= existing.updated_at) {
              await this.db.processing_jobs.put(row);
            }
          }
        } else {
          await this.db.app_settings.bulkPut(snapshot.app_settings);
          await this.db.module_states.bulkPut(snapshot.module_states);
          await this.db.workspaces.bulkPut(snapshot.workspaces);
          await this.db.notifications.bulkPut(snapshot.notifications);
          if (entities.length > 0) await this.db.entity_records.bulkPut(entities);
          if (docs.length > 0) await this.db.documents.bulkPut(docs);
          if (jobs.length > 0) await this.db.processing_jobs.bulkPut(jobs);
        }
      }
    );
  }

  async wipeAllData(): Promise<void> {
    await this.db.transaction(
      'rw',
      [
        this.db.app_settings,
        this.db.module_states,
        this.db.workspaces,
        this.db.notifications,
        this.db.entity_records,
        this.db.documents,
        this.db.processing_jobs
      ],
      async () => {
        await Promise.all([
          this.db.app_settings.clear(),
          this.db.module_states.clear(),
          this.db.workspaces.clear(),
          this.db.notifications.clear(),
          this.db.entity_records.clear(),
          this.db.documents.clear(),
          this.db.processing_jobs.clear()
        ]);
      }
    );
  }

  async estimateStorage(): Promise<StorageEstimate> {
    const snap = await this.exportSnapshot();
    let usageBytes: number | null = null;
    let quotaBytes: number | null = null;
    let persisted: boolean | null = null;
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? null;
        quotaBytes = est.quota ?? null;
      }
      if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
        persisted = await navigator.storage.persisted();
      }
    } catch {
      // Optional storage API may fail in restricted contexts.
    }
    return {
      engine: this.engine,
      usageBytes,
      quotaBytes,
      persisted,
      recordCounts: {
        app_settings: snap.app_settings.length,
        module_states: snap.module_states.length,
        workspaces: snap.workspaces.length,
        notifications: snap.notifications.length,
        entity_records: snap.entity_records?.length ?? 0,
        documents: snap.documents?.length ?? 0,
        processing_jobs: snap.processing_jobs?.length ?? 0
      }
    };
  }
}
