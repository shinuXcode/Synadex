export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const LATEST_SCHEMA_VERSION = 3;

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: '0001_initial_core',
    sql: `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS storage_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_app_settings_key ON app_settings(key);

CREATE TABLE IF NOT EXISTS module_states (
  id TEXT PRIMARY KEY,
  module_id TEXT NOT NULL UNIQUE,
  enabled INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_module_states_module_id ON module_states(module_id);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  is_active INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at INTEGER,
  snoozed_until INTEGER,
  dismissed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
`
  },
  {
    version: 2,
    name: '0002_domain_collections',
    sql: `
CREATE TABLE IF NOT EXISTS entity_records (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  workspace_id TEXT NOT NULL DEFAULT 'default',
  data_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS idx_entity_collection_ws ON entity_records(collection, workspace_id, deleted_at, updated_at DESC);
`
  },
  {
    version: 3,
    name: '0003_documents_and_jobs',
    sql: `
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL DEFAULT 'default',
  sha256 TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  doc_kind TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  page_count INTEGER,
  current_page INTEGER NOT NULL DEFAULT 1,
  blob_backend TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  source_institution TEXT,
  subject TEXT,
  chapter TEXT,
  lecture_label TEXT,
  status TEXT NOT NULL,
  error_message TEXT,
  last_opened_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_documents_sha256 ON documents(sha256, deleted_at);
CREATE INDEX IF NOT EXISTS idx_documents_ws_updated ON documents(workspace_id, deleted_at, updated_at DESC);

CREATE TABLE IF NOT EXISTS processing_jobs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL DEFAULT 'default',
  document_id TEXT,
  job_type TEXT NOT NULL,
  label TEXT NOT NULL,
  status TEXT NOT NULL,
  progress_pct INTEGER NOT NULL DEFAULT 0,
  processed_units INTEGER NOT NULL DEFAULT 0,
  total_units INTEGER NOT NULL DEFAULT 0,
  checkpoint_json TEXT,
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 2,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_status ON processing_jobs(status, updated_at DESC);
`
  }
];
