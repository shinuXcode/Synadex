import type {
  AppSettingRecord,
  DatabaseSnapshot,
  DocumentRecord,
  EntityRecord,
  ModuleStateRecord,
  NotificationRecord,
  ProcessingJobRecord,
  ProcessingJobStatus,
  StorageEngineId,
  StorageMetaRecord,
  WorkspaceRecord
} from '@synadex/shared';

export interface StorageEstimate {
  engine: StorageEngineId;
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
  recordCounts: {
    app_settings: number;
    module_states: number;
    workspaces: number;
    notifications: number;
    entity_records: number;
    documents: number;
    processing_jobs: number;
  };
}

export interface DatabaseAdapter {
  readonly engine: StorageEngineId;
  readonly schemaVersion: number;
  readonly deviceId: string;
  close(): Promise<void>;

  getMeta(key: string): Promise<StorageMetaRecord | null>;
  setMeta(key: string, value: string): Promise<void>;

  getSetting(key: string): Promise<AppSettingRecord | null>;
  getAllSettings(): Promise<AppSettingRecord[]>;
  setSetting(key: string, valueJson: string): Promise<AppSettingRecord>;
  deleteSetting(key: string): Promise<void>;

  getModuleStates(): Promise<ModuleStateRecord[]>;
  setModuleState(moduleId: string, enabled: boolean): Promise<ModuleStateRecord>;

  getWorkspaces(): Promise<WorkspaceRecord[]>;
  upsertWorkspace(record: Omit<WorkspaceRecord, 'revision'> & { revision?: number }): Promise<WorkspaceRecord>;

  getNotifications(includeDismissed?: boolean): Promise<NotificationRecord[]>;
  upsertNotification(record: Omit<NotificationRecord, 'revision'> & { revision?: number }): Promise<NotificationRecord>;
  deleteNotification(id: string): Promise<void>;

  listEntities(collection: string, workspaceId?: string): Promise<EntityRecord[]>;
  upsertEntity(collection: string, id: string, dataJson: string, workspaceId?: string): Promise<EntityRecord>;
  deleteEntity(collection: string, id: string): Promise<void>;

  listDocuments(workspaceId?: string): Promise<DocumentRecord[]>;
  getDocument(id: string): Promise<DocumentRecord | null>;
  findDocumentBySha256(sha256: string, workspaceId?: string): Promise<DocumentRecord | null>;
  upsertDocument(doc: Omit<DocumentRecord, 'revision'> & { revision?: number }): Promise<DocumentRecord>;
  deleteDocument(id: string): Promise<void>;

  listProcessingJobs(status?: ProcessingJobStatus): Promise<ProcessingJobRecord[]>;
  upsertProcessingJob(job: Omit<ProcessingJobRecord, 'revision'> & { revision?: number }): Promise<ProcessingJobRecord>;
  deleteProcessingJob(id: string): Promise<void>;

  exportSnapshot(): Promise<DatabaseSnapshot>;
  importSnapshot(snapshot: DatabaseSnapshot, mode: 'merge' | 'replace'): Promise<void>;
  wipeAllData(): Promise<void>;
  estimateStorage(): Promise<StorageEstimate>;
}

export class StorageLockedByAnotherTabError extends Error {
  readonly code = 'STORAGE_TAB_LOCKED';
  constructor() {
    super('Synadex is already open in another tab with an exclusive SQLite OPFS lock. Please close or switch to the active tab.');
    this.name = 'StorageLockedByAnotherTabError';
  }
}

export class StorageRecoveryError extends Error {
  readonly code = 'STORAGE_RECOVERY_REQUIRED';
  readonly lockedEngine: StorageEngineId;
  readonly causeDetail: string;
  constructor(lockedEngine: StorageEngineId, causeDetail: string) {
    super(
      `Your locked storage engine (${lockedEngine}) could not be opened (${causeDetail}). Synadex stopped safely instead of creating an empty fallback database.`
    );
    this.name = 'StorageRecoveryError';
    this.lockedEngine = lockedEngine;
    this.causeDetail = causeDetail;
  }
}

export interface StorageInitResult {
  adapter: DatabaseAdapter;
  engine: StorageEngineId;
  isFirstLaunch: boolean;
  fallbackReason: string | null;
}

export interface EngineMigrationResult {
  fromEngine: StorageEngineId;
  toEngine: StorageEngineId;
  verifiedCounts: {
    app_settings: number;
    module_states: number;
    workspaces: number;
    notifications: number;
    entity_records: number;
    documents: number;
    processing_jobs: number;
  };
}
