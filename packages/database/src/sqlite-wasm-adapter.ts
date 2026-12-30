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
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './schema';
import type { SqliteWorkerRequest, SqliteWorkerResponse } from './sqlite-opfs-worker-entry';
import {
  StorageLockedByAnotherTabError,
  type DatabaseAdapter,
  type StorageEstimate
} from './types';

export interface SqliteRawDb {
  exec(sql: string, opts?: { bind?: unknown[]; rowMode?: 'object'; callback?: (row: Record<string, unknown>) => void }): void;
  close(): void;
}

type SqliteExecRow = Record<string, unknown>;

interface SqliteExecClient {
  exec(sql: string, bind?: unknown[]): Promise<void>;
  queryAll(sql: string, bind?: unknown[]): Promise<SqliteExecRow[]>;
  execBatch(statements: Array<{ sql: string; bind?: unknown[] }>, transactional?: boolean): Promise<void>;
  close(): Promise<void>;
}

function mapSetting(r: SqliteExecRow): AppSettingRecord {
  return {
    id: String(r.id),
    key: String(r.key),
    value_json: String(r.value_json),
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
    deleted_at: r.deleted_at === null || r.deleted_at === undefined ? null : Number(r.deleted_at),
    revision: Number(r.revision),
    device_id: String(r.device_id)
  };
}

function mapModuleState(r: SqliteExecRow): ModuleStateRecord {
  return {
    id: String(r.id),
    module_id: String(r.module_id),
    enabled: Number(r.enabled) === 1,
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
    deleted_at: r.deleted_at === null || r.deleted_at === undefined ? null : Number(r.deleted_at),
    revision: Number(r.revision),
    device_id: String(r.device_id)
  };
}

function mapWorkspace(r: SqliteExecRow): WorkspaceRecord {
  return {
    id: String(r.id),
    name: String(r.name),
    kind: String(r.kind) as WorkspaceRecord['kind'],
    is_active: Number(r.is_active) === 1,
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
    deleted_at: r.deleted_at === null || r.deleted_at === undefined ? null : Number(r.deleted_at),
    revision: Number(r.revision),
    device_id: String(r.device_id)
  };
}

function mapNotification(r: SqliteExecRow): NotificationRecord {
  return {
    id: String(r.id),
    category: String(r.category) as NotificationRecord['category'],
    title: String(r.title),
    body: String(r.body),
    read_at: r.read_at === null || r.read_at === undefined ? null : Number(r.read_at),
    snoozed_until: r.snoozed_until === null || r.snoozed_until === undefined ? null : Number(r.snoozed_until),
    dismissed: Number(r.dismissed) === 1,
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
    deleted_at: r.deleted_at === null || r.deleted_at === undefined ? null : Number(r.deleted_at),
    revision: Number(r.revision),
    device_id: String(r.device_id)
  };
}

function mapEntity(r: SqliteExecRow): EntityRecord {
  return {
    collection: String(r.collection),
    id: String(r.id),
    workspace_id: String(r.workspace_id),
    data_json: String(r.data_json),
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
    deleted_at: r.deleted_at === null || r.deleted_at === undefined ? null : Number(r.deleted_at),
    revision: Number(r.revision),
    device_id: String(r.device_id)
  };
}

function mapDocument(r: SqliteExecRow): DocumentRecord {
  return {
    id: String(r.id),
    workspace_id: String(r.workspace_id),
    sha256: String(r.sha256),
    filename: String(r.filename),
    mime_type: String(r.mime_type),
    doc_kind: String(r.doc_kind) as DocumentRecord['doc_kind'],
    size_bytes: Number(r.size_bytes),
    page_count: r.page_count === null || r.page_count === undefined ? null : Number(r.page_count),
    current_page: Number(r.current_page),
    blob_backend: String(r.blob_backend) as DocumentRecord['blob_backend'],
    storage_key: String(r.storage_key),
    source_institution: r.source_institution === null || r.source_institution === undefined ? null : String(r.source_institution),
    subject: r.subject === null || r.subject === undefined ? null : String(r.subject),
    chapter: r.chapter === null || r.chapter === undefined ? null : String(r.chapter),
    lecture_label: r.lecture_label === null || r.lecture_label === undefined ? null : String(r.lecture_label),
    status: String(r.status) as DocumentRecord['status'],
    error_message: r.error_message === null || r.error_message === undefined ? null : String(r.error_message),
    last_opened_at: r.last_opened_at === null || r.last_opened_at === undefined ? null : Number(r.last_opened_at),
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
    deleted_at: r.deleted_at === null || r.deleted_at === undefined ? null : Number(r.deleted_at),
    revision: Number(r.revision),
    device_id: String(r.device_id)
  };
}

function mapProcessingJob(r: SqliteExecRow): ProcessingJobRecord {
  return {
    id: String(r.id),
    workspace_id: String(r.workspace_id),
    document_id: r.document_id === null || r.document_id === undefined ? null : String(r.document_id),
    job_type: String(r.job_type) as ProcessingJobRecord['job_type'],
    label: String(r.label),
    status: String(r.status) as ProcessingJobRecord['status'],
    progress_pct: Number(r.progress_pct),
    processed_units: Number(r.processed_units),
    total_units: Number(r.total_units),
    checkpoint_json: r.checkpoint_json === null || r.checkpoint_json === undefined ? null : String(r.checkpoint_json),
    error_message: r.error_message === null || r.error_message === undefined ? null : String(r.error_message),
    attempts: Number(r.attempts),
    max_retries: Number(r.max_retries),
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
    deleted_at: r.deleted_at === null || r.deleted_at === undefined ? null : Number(r.deleted_at),
    revision: Number(r.revision),
    device_id: String(r.device_id)
  };
}

function makeRawClient(db: SqliteRawDb): SqliteExecClient {
  return {
    async exec(sql, bind) {
      if (bind && bind.length > 0) db.exec(sql, { bind });
      else db.exec(sql);
    },
    async queryAll(sql, bind) {
      const rows: SqliteExecRow[] = [];
      db.exec(sql, { bind, rowMode: 'object', callback: (row) => rows.push(row) });
      return rows;
    },
    async execBatch(statements, transactional = true) {
      if (transactional) db.exec('BEGIN TRANSACTION;');
      try {
        for (const s of statements) {
          if (s.bind && s.bind.length > 0) db.exec(s.sql, { bind: s.bind });
          else db.exec(s.sql);
        }
        if (transactional) db.exec('COMMIT;');
      } catch (err) {
        if (transactional) db.exec('ROLLBACK;');
        throw err;
      }
    },
    async close() {
      db.close();
    }
  };
}

function runRawMigrations(db: SqliteRawDb): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL);');
  const rows: SqliteExecRow[] = [];
  db.exec('SELECT version FROM schema_migrations', { rowMode: 'object', callback: (r) => rows.push(r) });
  const applied = new Set(rows.map((r) => Number(r.version)));
  for (const mig of MIGRATIONS) {
    if (applied.has(mig.version)) continue;
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(mig.sql);
      db.exec('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?);', {
        bind: [mig.version, mig.name, nowMs()]
      });
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
}

class WorkerRpcClient implements SqliteExecClient {
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

  constructor(private worker: Worker) {
    this.worker.addEventListener('message', (event: MessageEvent<SqliteWorkerResponse>) => {
      const msg = event.data;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      this.pending.delete(msg.id);
      if (msg.ok) entry.resolve(msg.result);
      else entry.reject(new Error(msg.error));
    });
    this.worker.addEventListener('error', (event) => {
      const err = new Error(event.message || 'SQLite OPFS worker crashed.');
      for (const [, p] of this.pending) p.reject(err);
      this.pending.clear();
    });
  }

  request(payload: SqliteWorkerRequest extends infer T ? T extends { id: number } ? Omit<T, 'id'> : never : never): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ ...payload, id } as SqliteWorkerRequest);
    });
  }

  async exec(sql: string, bind?: unknown[]): Promise<void> {
    await this.request({ op: 'exec', sql, bind });
  }

  async queryAll(sql: string, bind?: unknown[]): Promise<SqliteExecRow[]> {
    return (await this.request({ op: 'queryAll', sql, bind })) as SqliteExecRow[];
  }

  async execBatch(statements: Array<{ sql: string; bind?: unknown[] }>, transactional = true): Promise<void> {
    await this.request({ op: 'execBatch', statements, transactional });
  }

  async close(): Promise<void> {
    try {
      await this.request({ op: 'close' });
    } finally {
      this.worker.terminate();
    }
  }
}

export class SQLiteWasmAdapter implements DatabaseAdapter {
  readonly engine = 'sqlite-wasm' as const;
  readonly schemaVersion = LATEST_SCHEMA_VERSION;
  private client: SqliteExecClient;
  private _deviceId: string;
  private releaseLock?: () => void;

  private constructor(client: SqliteExecClient, deviceId: string, releaseLock?: () => void) {
    this.client = client;
    this._deviceId = deviceId;
    this.releaseLock = releaseLock;
  }

  get deviceId(): string {
    return this._deviceId;
  }

  static fromRawDb(db: SqliteRawDb, releaseLock?: () => void): SQLiteWasmAdapter {
    runRawMigrations(db);
    const rows: SqliteExecRow[] = [];
    db.exec('SELECT value FROM storage_meta WHERE key = ?', {
      bind: ['device_id'],
      rowMode: 'object',
      callback: (r) => rows.push(r)
    });
    let deviceId = rows[0] ? String(rows[0].value) : null;
    if (!deviceId) {
      deviceId = createDeviceFingerprint();
      db.exec('INSERT OR REPLACE INTO storage_meta (key, value, updated_at) VALUES (?, ?, ?)', {
        bind: ['device_id', deviceId, nowMs()]
      });
    }
    db.exec('INSERT OR REPLACE INTO storage_meta (key, value, updated_at) VALUES (?, ?, ?)', {
      bind: ['schema_version', String(LATEST_SCHEMA_VERSION), nowMs()]
    });
    return new SQLiteWasmAdapter(makeRawClient(db), deviceId, releaseLock);
  }

  static async openOpfs(dbFileName = '/synadex_v1.sqlite3'): Promise<SQLiteWasmAdapter> {
    if (typeof Worker === 'undefined') {
      throw new Error('Web Workers are unavailable in this environment.');
    }

    let releaseLock: (() => void) | undefined;
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      const acquired = await new Promise<boolean>((resolve) => {
        navigator.locks.request(
          'synadex-sqlite-opfs-writer',
          { mode: 'exclusive', ifAvailable: true },
          (lock) => {
            if (!lock) {
              resolve(false);
              return Promise.resolve();
            }
            resolve(true);
            return new Promise<void>((release) => {
              releaseLock = release;
            });
          }
        );
      });
      if (!acquired) {
        throw new StorageLockedByAnotherTabError();
      }
    }

    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./sqlite-opfs-worker-entry.ts', import.meta.url), {
        type: 'module',
        name: 'synadex-sqlite-opfs-worker'
      });
      const rpc = new WorkerRpcClient(worker);
      const initRes = (await rpc.request({
        op: 'init',
        dbFileName,
        deviceIdCandidate: createDeviceFingerprint(),
        latestVersion: LATEST_SCHEMA_VERSION
      })) as { deviceId: string };
      return new SQLiteWasmAdapter(rpc, initRes.deviceId, releaseLock);
    } catch (err) {
      worker?.terminate();
      releaseLock?.();
      throw err;
    }
  }

  private async queryOne(sql: string, bind?: unknown[]): Promise<SqliteExecRow | null> {
    const rows = await this.client.queryAll(sql, bind);
    return rows[0] ?? null;
  }

  async close(): Promise<void> {
    try {
      await this.client.close();
    } finally {
      this.releaseLock?.();
      this.releaseLock = undefined;
    }
  }

  async getMeta(key: string): Promise<StorageMetaRecord | null> {
    const r = await this.queryOne('SELECT key, value, updated_at FROM storage_meta WHERE key = ?', [key]);
    if (!r) return null;
    return { key: String(r.key), value: String(r.value), updated_at: Number(r.updated_at) };
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.client.exec('INSERT OR REPLACE INTO storage_meta (key, value, updated_at) VALUES (?, ?, ?)', [
      key,
      value,
      nowMs()
    ]);
  }

  async getSetting(key: string): Promise<AppSettingRecord | null> {
    const r = await this.queryOne('SELECT * FROM app_settings WHERE key = ? AND deleted_at IS NULL', [key]);
    return r ? mapSetting(r) : null;
  }

  async getAllSettings(): Promise<AppSettingRecord[]> {
    return (await this.client.queryAll('SELECT * FROM app_settings WHERE deleted_at IS NULL')).map(mapSetting);
  }

  async setSetting(key: string, valueJson: string): Promise<AppSettingRecord> {
    const existingRow = await this.queryOne('SELECT * FROM app_settings WHERE key = ?', [key]);
    const ts = nowMs();
    if (existingRow) {
      const existing = mapSetting(existingRow);
      const next: AppSettingRecord = {
        ...existing,
        value_json: valueJson,
        updated_at: ts,
        deleted_at: null,
        revision: existing.revision + 1,
        device_id: this._deviceId
      };
      await this.client.exec(
        'UPDATE app_settings SET value_json = ?, updated_at = ?, deleted_at = NULL, revision = ?, device_id = ? WHERE id = ?',
        [next.value_json, next.updated_at, next.revision, next.device_id, next.id]
      );
      return next;
    }
    const next: AppSettingRecord = {
      id: generateId(),
      key,
      value_json: valueJson,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      revision: 1,
      device_id: this._deviceId
    };
    await this.client.exec(
      'INSERT INTO app_settings (id, key, value_json, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)',
      [next.id, next.key, next.value_json, next.created_at, next.updated_at, next.revision, next.device_id]
    );
    return next;
  }

  async deleteSetting(key: string): Promise<void> {
    const existingRow = await this.queryOne('SELECT id FROM app_settings WHERE key = ?', [key]);
    if (!existingRow) return;
    const ts = nowMs();
    await this.client.exec(
      'UPDATE app_settings SET deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE key = ?',
      [ts, ts, key]
    );
  }

  async getModuleStates(): Promise<ModuleStateRecord[]> {
    return (await this.client.queryAll('SELECT * FROM module_states WHERE deleted_at IS NULL')).map(mapModuleState);
  }

  async setModuleState(moduleId: string, enabled: boolean): Promise<ModuleStateRecord> {
    const existingRow = await this.queryOne('SELECT * FROM module_states WHERE module_id = ?', [moduleId]);
    const ts = nowMs();
    if (existingRow) {
      const existing = mapModuleState(existingRow);
      const next: ModuleStateRecord = {
        ...existing,
        enabled,
        updated_at: ts,
        deleted_at: null,
        revision: existing.revision + 1,
        device_id: this._deviceId
      };
      await this.client.exec(
        'UPDATE module_states SET enabled = ?, updated_at = ?, deleted_at = NULL, revision = ?, device_id = ? WHERE id = ?',
        [next.enabled ? 1 : 0, next.updated_at, next.revision, next.device_id, next.id]
      );
      return next;
    }
    const next: ModuleStateRecord = {
      id: generateId(),
      module_id: moduleId,
      enabled,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      revision: 1,
      device_id: this._deviceId
    };
    await this.client.exec(
      'INSERT INTO module_states (id, module_id, enabled, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)',
      [next.id, next.module_id, next.enabled ? 1 : 0, next.created_at, next.updated_at, next.revision, next.device_id]
    );
    return next;
  }

  async getWorkspaces(): Promise<WorkspaceRecord[]> {
    return (await this.client.queryAll('SELECT * FROM workspaces WHERE deleted_at IS NULL')).map(mapWorkspace);
  }

  async upsertWorkspace(
    input: Omit<WorkspaceRecord, 'revision'> & { revision?: number }
  ): Promise<WorkspaceRecord> {
    const existingRow = await this.queryOne('SELECT revision FROM workspaces WHERE id = ?', [input.id]);
    const revision = input.revision ?? (existingRow ? Number(existingRow.revision) + 1 : 1);
    const next: WorkspaceRecord = { ...input, revision };
    await this.client.exec(
      'INSERT OR REPLACE INTO workspaces (id, name, kind, is_active, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [next.id, next.name, next.kind, next.is_active ? 1 : 0, next.created_at, next.updated_at, next.deleted_at, next.revision, next.device_id]
    );
    return next;
  }

  async getNotifications(includeDismissed = false): Promise<NotificationRecord[]> {
    const sql = includeDismissed
      ? 'SELECT * FROM notifications WHERE deleted_at IS NULL ORDER BY created_at DESC'
      : 'SELECT * FROM notifications WHERE deleted_at IS NULL AND dismissed = 0 ORDER BY created_at DESC';
    return (await this.client.queryAll(sql)).map(mapNotification);
  }

  async upsertNotification(
    input: Omit<NotificationRecord, 'revision'> & { revision?: number }
  ): Promise<NotificationRecord> {
    const existingRow = await this.queryOne('SELECT revision FROM notifications WHERE id = ?', [input.id]);
    const revision = input.revision ?? (existingRow ? Number(existingRow.revision) + 1 : 1);
    const next: NotificationRecord = { ...input, revision };
    await this.client.exec(
      'INSERT OR REPLACE INTO notifications (id, category, title, body, read_at, snoozed_until, dismissed, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        next.id,
        next.category,
        next.title,
        next.body,
        next.read_at,
        next.snoozed_until,
        next.dismissed ? 1 : 0,
        next.created_at,
        next.updated_at,
        next.deleted_at,
        next.revision,
        next.device_id
      ]
    );
    return next;
  }

  async deleteNotification(id: string): Promise<void> {
    await this.client.exec('DELETE FROM notifications WHERE id = ?', [id]);
  }

  async listEntities(collection: string, workspaceId?: string): Promise<EntityRecord[]> {
    const rows = workspaceId
      ? await this.client.queryAll(
          'SELECT * FROM entity_records WHERE collection = ? AND workspace_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC',
          [collection, workspaceId]
        )
      : await this.client.queryAll(
          'SELECT * FROM entity_records WHERE collection = ? AND deleted_at IS NULL ORDER BY updated_at DESC',
          [collection]
        );
    return rows.map(mapEntity);
  }

  async upsertEntity(
    collection: string,
    id: string,
    dataJson: string,
    workspaceId = 'default'
  ): Promise<EntityRecord> {
    const existingRow = await this.queryOne(
      'SELECT * FROM entity_records WHERE collection = ? AND id = ?',
      [collection, id]
    );
    const ts = nowMs();
    const next: EntityRecord = existingRow
      ? {
          ...mapEntity(existingRow),
          workspace_id: workspaceId,
          data_json: dataJson,
          updated_at: ts,
          deleted_at: null,
          revision: Number(existingRow.revision) + 1,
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
    await this.client.exec(
      'INSERT OR REPLACE INTO entity_records (collection, id, workspace_id, data_json, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [next.collection, next.id, next.workspace_id, next.data_json, next.created_at, next.updated_at, next.deleted_at, next.revision, next.device_id]
    );
    return next;
  }

  async deleteEntity(collection: string, id: string): Promise<void> {
    const ts = nowMs();
    await this.client.exec(
      'UPDATE entity_records SET deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE collection = ? AND id = ?',
      [ts, ts, collection, id]
    );
  }

  async listDocuments(workspaceId?: string): Promise<DocumentRecord[]> {
    const rows = workspaceId
      ? await this.client.queryAll(
          'SELECT * FROM documents WHERE workspace_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC',
          [workspaceId]
        )
      : await this.client.queryAll('SELECT * FROM documents WHERE deleted_at IS NULL ORDER BY updated_at DESC');
    return rows.map(mapDocument);
  }

  async getDocument(id: string): Promise<DocumentRecord | null> {
    const r = await this.queryOne('SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL', [id]);
    return r ? mapDocument(r) : null;
  }

  async findDocumentBySha256(sha256: string, workspaceId?: string): Promise<DocumentRecord | null> {
    const r = workspaceId
      ? await this.queryOne(
          'SELECT * FROM documents WHERE sha256 = ? AND workspace_id = ? AND deleted_at IS NULL LIMIT 1',
          [sha256, workspaceId]
        )
      : await this.queryOne('SELECT * FROM documents WHERE sha256 = ? AND deleted_at IS NULL LIMIT 1', [sha256]);
    return r ? mapDocument(r) : null;
  }

  async upsertDocument(
    input: Omit<DocumentRecord, 'revision'> & { revision?: number }
  ): Promise<DocumentRecord> {
    const existingRow = await this.queryOne('SELECT revision FROM documents WHERE id = ?', [input.id]);
    const revision = input.revision ?? (existingRow ? Number(existingRow.revision) + 1 : 1);
    const next: DocumentRecord = { ...input, revision };
    await this.client.exec(
      `INSERT OR REPLACE INTO documents (
        id, workspace_id, sha256, filename, mime_type, doc_kind, size_bytes, page_count, current_page,
        blob_backend, storage_key, source_institution, subject, chapter, lecture_label, status,
        error_message, last_opened_at, created_at, updated_at, deleted_at, revision, device_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        next.id, next.workspace_id, next.sha256, next.filename, next.mime_type, next.doc_kind,
        next.size_bytes, next.page_count, next.current_page, next.blob_backend, next.storage_key,
        next.source_institution, next.subject, next.chapter, next.lecture_label, next.status,
        next.error_message, next.last_opened_at, next.created_at, next.updated_at, next.deleted_at,
        next.revision, next.device_id
      ]
    );
    return next;
  }

  async deleteDocument(id: string): Promise<void> {
    const ts = nowMs();
    await this.client.exec(
      'UPDATE documents SET deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?',
      [ts, ts, id]
    );
  }

  async listProcessingJobs(status?: ProcessingJobStatus): Promise<ProcessingJobRecord[]> {
    const rows = status
      ? await this.client.queryAll(
          'SELECT * FROM processing_jobs WHERE status = ? AND deleted_at IS NULL ORDER BY updated_at DESC',
          [status]
        )
      : await this.client.queryAll('SELECT * FROM processing_jobs WHERE deleted_at IS NULL ORDER BY updated_at DESC');
    return rows.map(mapProcessingJob);
  }

  async upsertProcessingJob(
    input: Omit<ProcessingJobRecord, 'revision'> & { revision?: number }
  ): Promise<ProcessingJobRecord> {
    const existingRow = await this.queryOne('SELECT revision FROM processing_jobs WHERE id = ?', [input.id]);
    const revision = input.revision ?? (existingRow ? Number(existingRow.revision) + 1 : 1);
    const next: ProcessingJobRecord = { ...input, revision };
    await this.client.exec(
      `INSERT OR REPLACE INTO processing_jobs (
        id, workspace_id, document_id, job_type, label, status, progress_pct, processed_units,
        total_units, checkpoint_json, error_message, attempts, max_retries,
        created_at, updated_at, deleted_at, revision, device_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        next.id, next.workspace_id, next.document_id, next.job_type, next.label, next.status,
        next.progress_pct, next.processed_units, next.total_units, next.checkpoint_json,
        next.error_message, next.attempts, next.max_retries, next.created_at, next.updated_at,
        next.deleted_at, next.revision, next.device_id
      ]
    );
    return next;
  }

  async deleteProcessingJob(id: string): Promise<void> {
    const ts = nowMs();
    await this.client.exec(
      'UPDATE processing_jobs SET deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?',
      [ts, ts, id]
    );
  }

  async exportSnapshot(): Promise<DatabaseSnapshot> {
    const [app_settings, module_states, workspaces, notifications, entity_rows, doc_rows, job_rows] =
      await Promise.all([
        this.getAllSettings(),
        this.getModuleStates(),
        this.getWorkspaces(),
        this.getNotifications(true),
        this.client.queryAll('SELECT * FROM entity_records WHERE deleted_at IS NULL'),
        this.client.queryAll('SELECT * FROM documents WHERE deleted_at IS NULL'),
        this.client.queryAll('SELECT * FROM processing_jobs WHERE deleted_at IS NULL')
      ]);
    return {
      app_settings,
      module_states,
      workspaces,
      notifications,
      entity_records: entity_rows.map(mapEntity),
      documents: doc_rows.map(mapDocument),
      processing_jobs: job_rows.map(mapProcessingJob)
    };
  }

  async importSnapshot(snapshot: DatabaseSnapshot, mode: 'merge' | 'replace'): Promise<void> {
    const entities = snapshot.entity_records ?? [];
    const docs = snapshot.documents ?? [];
    const jobs = snapshot.processing_jobs ?? [];
    const statements: Array<{ sql: string; bind?: unknown[] }> = [];
    if (mode === 'replace') {
      statements.push(
        { sql: 'DELETE FROM app_settings;' },
        { sql: 'DELETE FROM module_states;' },
        { sql: 'DELETE FROM workspaces;' },
        { sql: 'DELETE FROM notifications;' },
        { sql: 'DELETE FROM entity_records;' },
        { sql: 'DELETE FROM documents;' },
        { sql: 'DELETE FROM processing_jobs;' }
      );
    }

    for (const row of snapshot.app_settings) {
      if (mode === 'merge') {
        const existing = await this.queryOne('SELECT id, updated_at FROM app_settings WHERE key = ?', [row.key]);
        if (existing && row.updated_at < Number(existing.updated_at)) continue;
        const id = existing ? String(existing.id) : row.id;
        statements.push({
          sql: 'INSERT OR REPLACE INTO app_settings (id, key, value_json, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          bind: [id, row.key, row.value_json, row.created_at, row.updated_at, row.deleted_at, row.revision, row.device_id]
        });
      } else {
        statements.push({
          sql: 'INSERT OR REPLACE INTO app_settings (id, key, value_json, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          bind: [row.id, row.key, row.value_json, row.created_at, row.updated_at, row.deleted_at, row.revision, row.device_id]
        });
      }
    }

    for (const row of snapshot.module_states) {
      if (mode === 'merge') {
        const existing = await this.queryOne('SELECT id, updated_at FROM module_states WHERE module_id = ?', [row.module_id]);
        if (existing && row.updated_at < Number(existing.updated_at)) continue;
        const id = existing ? String(existing.id) : row.id;
        statements.push({
          sql: 'INSERT OR REPLACE INTO module_states (id, module_id, enabled, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          bind: [id, row.module_id, row.enabled ? 1 : 0, row.created_at, row.updated_at, row.deleted_at, row.revision, row.device_id]
        });
      } else {
        statements.push({
          sql: 'INSERT OR REPLACE INTO module_states (id, module_id, enabled, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          bind: [row.id, row.module_id, row.enabled ? 1 : 0, row.created_at, row.updated_at, row.deleted_at, row.revision, row.device_id]
        });
      }
    }

    for (const row of snapshot.workspaces) {
      if (mode === 'merge') {
        const existing = await this.queryOne('SELECT updated_at FROM workspaces WHERE id = ?', [row.id]);
        if (existing && row.updated_at < Number(existing.updated_at)) continue;
      }
      statements.push({
        sql: 'INSERT OR REPLACE INTO workspaces (id, name, kind, is_active, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        bind: [row.id, row.name, row.kind, row.is_active ? 1 : 0, row.created_at, row.updated_at, row.deleted_at, row.revision, row.device_id]
      });
    }

    for (const row of snapshot.notifications) {
      if (mode === 'merge') {
        const existing = await this.queryOne('SELECT updated_at FROM notifications WHERE id = ?', [row.id]);
        if (existing && row.updated_at < Number(existing.updated_at)) continue;
      }
      statements.push({
        sql: 'INSERT OR REPLACE INTO notifications (id, category, title, body, read_at, snoozed_until, dismissed, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        bind: [row.id, row.category, row.title, row.body, row.read_at, row.snoozed_until, row.dismissed ? 1 : 0, row.created_at, row.updated_at, row.deleted_at, row.revision, row.device_id]
      });
    }

    for (const row of entities) {
      if (mode === 'merge') {
        const existing = await this.queryOne(
          'SELECT updated_at FROM entity_records WHERE collection = ? AND id = ?',
          [row.collection, row.id]
        );
        if (existing && row.updated_at < Number(existing.updated_at)) continue;
      }
      statements.push({
        sql: 'INSERT OR REPLACE INTO entity_records (collection, id, workspace_id, data_json, created_at, updated_at, deleted_at, revision, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        bind: [row.collection, row.id, row.workspace_id, row.data_json, row.created_at, row.updated_at, row.deleted_at, row.revision, row.device_id]
      });
    }

    for (const row of docs) {
      if (mode === 'merge') {
        const existing = await this.queryOne('SELECT updated_at FROM documents WHERE id = ?', [row.id]);
        if (existing && row.updated_at < Number(existing.updated_at)) continue;
      }
      statements.push({
        sql: `INSERT OR REPLACE INTO documents (
          id, workspace_id, sha256, filename, mime_type, doc_kind, size_bytes, page_count, current_page,
          blob_backend, storage_key, source_institution, subject, chapter, lecture_label, status,
          error_message, last_opened_at, created_at, updated_at, deleted_at, revision, device_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        bind: [
          row.id, row.workspace_id, row.sha256, row.filename, row.mime_type, row.doc_kind,
          row.size_bytes, row.page_count, row.current_page, row.blob_backend, row.storage_key,
          row.source_institution, row.subject, row.chapter, row.lecture_label, row.status,
          row.error_message, row.last_opened_at, row.created_at, row.updated_at, row.deleted_at,
          row.revision, row.device_id
        ]
      });
    }

    for (const row of jobs) {
      if (mode === 'merge') {
        const existing = await this.queryOne('SELECT updated_at FROM processing_jobs WHERE id = ?', [row.id]);
        if (existing && row.updated_at < Number(existing.updated_at)) continue;
      }
      statements.push({
        sql: `INSERT OR REPLACE INTO processing_jobs (
          id, workspace_id, document_id, job_type, label, status, progress_pct, processed_units,
          total_units, checkpoint_json, error_message, attempts, max_retries,
          created_at, updated_at, deleted_at, revision, device_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        bind: [
          row.id, row.workspace_id, row.document_id, row.job_type, row.label, row.status,
          row.progress_pct, row.processed_units, row.total_units, row.checkpoint_json,
          row.error_message, row.attempts, row.max_retries, row.created_at, row.updated_at,
          row.deleted_at, row.revision, row.device_id
        ]
      });
    }

    await this.client.execBatch(statements, true);
  }

  async wipeAllData(): Promise<void> {
    await this.client.execBatch([
      { sql: 'DELETE FROM app_settings;' },
      { sql: 'DELETE FROM module_states;' },
      { sql: 'DELETE FROM workspaces;' },
      { sql: 'DELETE FROM notifications;' },
      { sql: 'DELETE FROM entity_records;' },
      { sql: 'DELETE FROM documents;' },
      { sql: 'DELETE FROM processing_jobs;' }
    ]);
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
