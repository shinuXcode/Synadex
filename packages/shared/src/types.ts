export type Locale = 'en' | 'hi' | 'hi-Latn';
export type ThemeMode = 'dark' | 'light' | 'system' | 'high-contrast';
export type TextScale = 85 | 100 | 115 | 130 | 150;
export type GraphicsTier = 0 | 1 | 2;
export type StorageEngineId = 'sqlite-wasm' | 'dexie';

export type PlatformId = 'web' | 'android' | 'windows' | 'macos' | 'linux' | 'ios';
export type PlatformSupportLevel = 'full' | 'partial' | 'unsupported';

export interface SyncRecordMeta {
  id: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
  revision: number;
  device_id: string;
}

export interface StorageMetaRecord {
  key: string;
  value: string;
  updated_at: number;
}

export interface AppSettingRecord extends SyncRecordMeta {
  key: string;
  value_json: string;
}

export interface ModuleStateRecord extends SyncRecordMeta {
  module_id: string;
  enabled: boolean;
}

export interface WorkspaceRecord extends SyncRecordMeta {
  name: string;
  kind: 'default' | 'jee' | 'school' | 'coding' | 'revision' | 'exam' | 'custom';
  is_active: boolean;
}

export type NotificationCategory =
  | 'study'
  | 'revision'
  | 'exam'
  | 'mock_test'
  | 'resource'
  | 'focus'
  | 'break'
  | 'backup'
  | 'sync'
  | 'integration'
  | 'storage'
  | 'deadline';

export interface NotificationRecord extends SyncRecordMeta {
  category: NotificationCategory;
  title: string;
  body: string;
  read_at: number | null;
  snoozed_until: number | null;
  dismissed: boolean;
}

export interface OnboardingState {
  completed: boolean;
  skipped: boolean;
  currentStep: number;
  completedAt: number | null;
  language: Locale;
  selectedExamLabel: string;
  educationLevel: string;
  targetDate: string;
  dailyStudyMinutes: number;
  subjects: string[];
  preferredStudyMode: string;
  dashboardPreset: string;
  byocDeferred: boolean;
  connectDeferred: boolean;
  focusDeferred: boolean;
}

export interface DeviceCapabilities {
  graphicsTier: GraphicsTier;
  prefersReducedMotion: boolean;
  supportsOpfs: boolean;
  supportsWebLocks: boolean;
  supportsWebCrypto: boolean;
  supportsPersistentStorage: boolean;
  isOnline: boolean;
  hardwareConcurrency: number;
  deviceMemoryGb: number | null;
  hasWebGl: boolean;
}

export interface ManualSection {
  id: string;
  anchor: string;
  title: string;
  summary: string;
  phaseAvailable: string;
  content: string[];
  keywords: string[];
}

export interface EntityRecord extends SyncRecordMeta {
  collection: string;
  workspace_id: string;
  data_json: string;
}

export type DocumentKind = 'pdf' | 'image' | 'csv' | 'json' | 'text' | 'markdown' | 'ics' | 'other';
export type DocumentStatus = 'queued' | 'processing' | 'ready' | 'duplicate' | 'failed' | 'cancelled';
export type BlobBackendId = 'opfs' | 'idb' | 'memory';

export interface DocumentRecord extends SyncRecordMeta {
  workspace_id: string;
  sha256: string;
  filename: string;
  mime_type: string;
  doc_kind: DocumentKind;
  size_bytes: number;
  page_count: number | null;
  current_page: number;
  blob_backend: BlobBackendId;
  storage_key: string;
  source_institution: string | null;
  subject: string | null;
  chapter: string | null;
  lecture_label: string | null;
  status: DocumentStatus;
  error_message: string | null;
  last_opened_at: number | null;
}

export type ProcessingJobType = 'document-import' | 'pdf-inspect' | 'ocr' | 'extract' | 'planner-import';
export type ProcessingJobStatus = 'pending' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled';

export interface ProcessingJobRecord extends SyncRecordMeta {
  workspace_id: string;
  document_id: string | null;
  job_type: ProcessingJobType;
  label: string;
  status: ProcessingJobStatus;
  progress_pct: number;
  processed_units: number;
  total_units: number;
  checkpoint_json: string | null;
  error_message: string | null;
  attempts: number;
  max_retries: number;
}

export interface DatabaseSnapshot {
  app_settings: AppSettingRecord[];
  module_states: ModuleStateRecord[];
  workspaces: WorkspaceRecord[];
  notifications: NotificationRecord[];
  entity_records?: EntityRecord[];
  documents?: DocumentRecord[];
  processing_jobs?: ProcessingJobRecord[];
}
