import { z } from 'zod';

export const localeSchema = z.enum(['en', 'hi', 'hi-Latn']);
export const themeModeSchema = z.enum(['dark', 'light', 'system', 'high-contrast']);
export const textScaleSchema = z.union([
  z.literal(85),
  z.literal(100),
  z.literal(115),
  z.literal(130),
  z.literal(150)
]);

export const storageEngineIdSchema = z.enum(['sqlite-wasm', 'dexie']);

export const syncMetaSchema = z.object({
  id: z.string().min(1),
  created_at: z.number().int().nonnegative(),
  updated_at: z.number().int().nonnegative(),
  deleted_at: z.number().int().nonnegative().nullable(),
  revision: z.number().int().positive(),
  device_id: z.string().min(1)
});

export const appSettingRecordSchema = syncMetaSchema.extend({
  key: z.string().min(1),
  value_json: z.string()
});

export const moduleStateRecordSchema = syncMetaSchema.extend({
  module_id: z.string().min(1),
  enabled: z.boolean()
});

export const workspaceRecordSchema = syncMetaSchema.extend({
  name: z.string().min(1).max(100),
  kind: z.enum(['default', 'jee', 'school', 'coding', 'revision', 'exam', 'custom']),
  is_active: z.boolean()
});

export const notificationCategorySchema = z.enum([
  'study',
  'revision',
  'exam',
  'mock_test',
  'resource',
  'focus',
  'break',
  'backup',
  'sync',
  'integration',
  'storage',
  'deadline'
]);

export const notificationRecordSchema = syncMetaSchema.extend({
  category: notificationCategorySchema,
  title: z.string().min(1).max(200),
  body: z.string().max(2000),
  read_at: z.number().int().nonnegative().nullable(),
  snoozed_until: z.number().int().nonnegative().nullable(),
  dismissed: z.boolean()
});

export const entityRecordSchema = syncMetaSchema.extend({
  collection: z.string().min(1).max(80),
  workspace_id: z.string().min(1).max(100),
  data_json: z.string()
});

export const documentKindSchema = z.enum(['pdf', 'image', 'csv', 'json', 'text', 'markdown', 'ics', 'other']);
export const documentStatusSchema = z.enum(['queued', 'processing', 'ready', 'duplicate', 'failed', 'cancelled']);
export const blobBackendIdSchema = z.enum(['opfs', 'idb', 'memory']);

export const documentRecordSchema = syncMetaSchema.extend({
  workspace_id: z.string().min(1).max(100),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  filename: z.string().min(1).max(500),
  mime_type: z.string().min(1).max(200),
  doc_kind: documentKindSchema,
  size_bytes: z.number().int().nonnegative(),
  page_count: z.number().int().positive().nullable(),
  current_page: z.number().int().positive(),
  blob_backend: blobBackendIdSchema,
  storage_key: z.string().min(1).max(200),
  source_institution: z.string().max(200).nullable(),
  subject: z.string().max(200).nullable(),
  chapter: z.string().max(200).nullable(),
  lecture_label: z.string().max(200).nullable(),
  status: documentStatusSchema,
  error_message: z.string().max(2000).nullable(),
  last_opened_at: z.number().int().nonnegative().nullable()
});

export const processingJobTypeSchema = z.enum(['document-import', 'pdf-inspect', 'ocr', 'extract', 'planner-import']);
export const processingJobStatusSchema = z.enum(['pending', 'running', 'paused', 'done', 'failed', 'cancelled']);

export const processingJobRecordSchema = syncMetaSchema.extend({
  workspace_id: z.string().min(1).max(100),
  document_id: z.string().min(1).nullable(),
  job_type: processingJobTypeSchema,
  label: z.string().min(1).max(300),
  status: processingJobStatusSchema,
  progress_pct: z.number().int().min(0).max(100),
  processed_units: z.number().int().nonnegative(),
  total_units: z.number().int().nonnegative(),
  checkpoint_json: z.string().nullable(),
  error_message: z.string().max(2000).nullable(),
  attempts: z.number().int().nonnegative(),
  max_retries: z.number().int().nonnegative()
});

export const databaseSnapshotSchema = z.object({
  app_settings: z.array(appSettingRecordSchema),
  module_states: z.array(moduleStateRecordSchema),
  workspaces: z.array(workspaceRecordSchema),
  notifications: z.array(notificationRecordSchema),
  entity_records: z.array(entityRecordSchema).optional(),
  documents: z.array(documentRecordSchema).optional(),
  processing_jobs: z.array(processingJobRecordSchema).optional()
});

export const backupArchiveSchema = z.object({
  format: z.literal('synadex-backup'),
  formatVersion: z.literal(1),
  schemaVersion: z.number().int().positive(),
  appVersion: z.string().min(1),
  exportedAt: z.string().min(1),
  sourceEngine: storageEngineIdSchema,
  deviceId: z.string().min(1),
  counts: z.object({
    app_settings: z.number().int().nonnegative(),
    module_states: z.number().int().nonnegative(),
    workspaces: z.number().int().nonnegative(),
    notifications: z.number().int().nonnegative(),
    entity_records: z.number().int().nonnegative().optional(),
    documents: z.number().int().nonnegative().optional(),
    processing_jobs: z.number().int().nonnegative().optional()
  }),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  data: databaseSnapshotSchema
});

export const encryptedEnvelopeSchema = z.object({
  format: z.literal('synadex-backup-encrypted'),
  formatVersion: z.literal(1),
  kdf: z.literal('PBKDF2-SHA256'),
  iterations: z.number().int().min(100000),
  cipher: z.literal('AES-GCM-256'),
  saltB64: z.string().min(1),
  ivB64: z.string().min(1),
  ciphertextB64: z.string().min(1)
});

export type BackupArchive = z.infer<typeof backupArchiveSchema>;
export type EncryptedBackupEnvelope = z.infer<typeof encryptedEnvelopeSchema>;
