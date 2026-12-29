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

export interface DatabaseSnapshot {
  app_settings: AppSettingRecord[];
  module_states: ModuleStateRecord[];
  workspaces: WorkspaceRecord[];
  notifications: NotificationRecord[];
  entity_records?: EntityRecord[];
}
