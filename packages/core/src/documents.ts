import {
  generateId,
  nowMs,
  type DocumentKind,
  type DocumentRecord,
  type ProcessingJobRecord
} from '@synadex/shared';
import type { BlobStoreAdapter, DatabaseAdapter } from '@synadex/database';

/* ============================================================================
 * M1 — Smart Document Import & Persistent Queue (@synadex/core/documents)
 * Lazy subpath export — keeps zero bytes out of the 200 KB core shell bundle.
 *
 * Guarantees:
 * - Full-file SHA-256 content-addressed deduplication (fixes old 64 KB bug).
 * - Original documents stored ONCE as raw binary (OPFS primary, IDB fallback).
 * - Persistent processing jobs with page-level checkpoint & crash recovery.
 * - Zero hardcoded institution/coaching assumptions.
 * - Zero silent fabrication of metadata when uncertain.
 * ============================================================================ */

export interface ClassifiedFile {
  kind: DocumentKind;
  normalizedMime: string;
  extension: string;
  supported: boolean;
}

const EXT_MAP: Record<string, { kind: DocumentKind; mime: string }> = {
  pdf: { kind: 'pdf', mime: 'application/pdf' },
  png: { kind: 'image', mime: 'image/png' },
  jpg: { kind: 'image', mime: 'image/jpeg' },
  jpeg: { kind: 'image', mime: 'image/jpeg' },
  webp: { kind: 'image', mime: 'image/webp' },
  csv: { kind: 'csv', mime: 'text/csv' },
  json: { kind: 'json', mime: 'application/json' },
  txt: { kind: 'text', mime: 'text/plain' },
  md: { kind: 'markdown', mime: 'text/markdown' },
  markdown: { kind: 'markdown', mime: 'text/markdown' },
  ics: { kind: 'ics', mime: 'text/calendar' }
};

export const SUPPORTED_IMPORT_ACCEPT =
  '.pdf,.png,.jpg,.jpeg,.webp,.csv,.json,.txt,.md,.markdown,.ics,application/pdf,image/png,image/jpeg,image/webp,text/csv,application/json,text/plain,text/markdown,text/calendar';

export function classifyDocumentFile(filename: string, mimeType = ''): ClassifiedFile {
  const cleanName = filename.trim();
  const dotIdx = cleanName.lastIndexOf('.');
  const extension = dotIdx >= 0 ? cleanName.slice(dotIdx + 1).toLowerCase() : '';
  const byExt = EXT_MAP[extension];
  if (byExt) {
    return {
      kind: byExt.kind,
      normalizedMime: mimeType && mimeType.trim() ? mimeType.trim() : byExt.mime,
      extension,
      supported: true
    };
  }

  const m = mimeType.trim().toLowerCase();
  if (m === 'application/pdf') return { kind: 'pdf', normalizedMime: m, extension: extension || 'pdf', supported: true };
  if (m === 'image/png' || m === 'image/jpeg' || m === 'image/webp') {
    return { kind: 'image', normalizedMime: m, extension: extension || m.split('/')[1]!, supported: true };
  }
  if (m === 'text/csv') return { kind: 'csv', normalizedMime: m, extension: extension || 'csv', supported: true };
  if (m === 'application/json') return { kind: 'json', normalizedMime: m, extension: extension || 'json', supported: true };
  if (m === 'text/markdown') return { kind: 'markdown', normalizedMime: m, extension: extension || 'md', supported: true };
  if (m === 'text/calendar') return { kind: 'ics', normalizedMime: m, extension: extension || 'ics', supported: true };
  if (m === 'text/plain') return { kind: 'text', normalizedMime: m, extension: extension || 'txt', supported: true };

  return {
    kind: 'other',
    normalizedMime: m || 'application/octet-stream',
    extension,
    supported: false
  };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Real full-file SHA-256 content hash via Web Crypto (fixes the old 64 KB prefix bug). */
export async function computeFullFileSha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return bytesToHex(new Uint8Array(digest));
}

export interface DocumentFilenameHints {
  subject: string | null;
  chapter: string | null;
  lectureLabel: string | null;
}

const KNOWN_SUBJECTS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(physics|phy)\b/i, label: 'Physics' },
  { pattern: /\b(chemistry|chem)\b/i, label: 'Chemistry' },
  { pattern: /\b(mathematics|maths?|calculus|algebra)\b/i, label: 'Mathematics' },
  { pattern: /\b(biology|botany|zoology|bio)\b/i, label: 'Biology' }
];

/**
 * Conservative filename hint extractor: suggests lecture number / subject ONLY
 * when unambiguously present. Never invents chapter names or hardcodes any institute.
 */
export function detectDocumentHintsFromFilename(filename: string): DocumentFilenameHints {
  const base = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const lecMatch = base.match(/\b(?:lecture|lec|l)\s*0*(\d{1,3})\b/i);
  const lectureLabel = lecMatch?.[1] ? `Lecture ${lecMatch[1].padStart(2, '0')}` : null;

  let subject: string | null = null;
  for (const s of KNOWN_SUBJECTS) {
    if (s.pattern.test(base)) {
      subject = s.label;
      break;
    }
  }

  let chapter: string | null = null;
  if (lecMatch) {
    const stripped = base
      .replace(lecMatch[0], ' ')
      .replace(/\b(notes?|class|classnotes|handwritten|dpp|sheet|pdf|final|annotated)\b/gi, ' ')
      .replace(/\b(physics|phy|chemistry|chem|mathematics|maths?|biology|bio)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (stripped.length >= 3 && stripped.length <= 80 && /[a-zA-Z]{3}/.test(stripped)) {
      chapter = stripped;
    }
  }

  return { subject, chapter, lectureLabel };
}

export interface ImportFileInput {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
  subject?: string;
  chapter?: string;
  lectureLabel?: string;
  sourceInstitution?: string;
}

export interface ImportFileResult {
  filename: string;
  status: 'imported' | 'duplicate' | 'unsupported' | 'failed' | 'cancelled';
  document: DocumentRecord | null;
  duplicateOfId: string | null;
  job: ProcessingJobRecord;
  error?: string;
}

export interface ImportBatchSummary {
  total: number;
  imported: number;
  duplicates: number;
  unsupported: number;
  failed: number;
  cancelled: number;
  results: ImportFileResult[];
}

export interface ImportPipelineDeps {
  adapter: DatabaseAdapter;
  blobStore: BlobStoreAdapter;
  workspaceId: string;
  inspectPdfPageCount?: (bytes: Uint8Array) => Promise<number | null>;
  onProgress?: (job: ProcessingJobRecord) => void;
  signal?: AbortSignal;
}

async function persistJob(
  adapter: DatabaseAdapter,
  job: ProcessingJobRecord,
  onProgress?: (j: ProcessingJobRecord) => void
): Promise<ProcessingJobRecord> {
  const saved = await adapter.upsertProcessingJob({ ...job, updated_at: nowMs() });
  onProgress?.(saved);
  return saved;
}

function makeJob(
  workspaceId: string,
  deviceId: string,
  label: string,
  totalUnits: number
): ProcessingJobRecord {
  const ts = nowMs();
  return {
    id: generateId(),
    workspace_id: workspaceId,
    document_id: null,
    job_type: 'document-import',
    label,
    status: 'pending',
    progress_pct: 0,
    processed_units: 0,
    total_units: totalUnits,
    checkpoint_json: JSON.stringify({ stage: 'queued' }),
    error_message: null,
    attempts: 1,
    max_retries: 2,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    revision: 1,
    device_id: deviceId
  };
}

function countTextLines(bytes: Uint8Array): number {
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (!text.trim()) return 0;
  return text.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
}

/**
 * Ingests a single file into the persistent job queue, checks full-file SHA-256
 * duplicates, stores original binary ONCE in the content-addressed blob store,
 * inspects metadata (e.g. PDF page count), and persists the DocumentRecord.
 */
export async function importSingleDocument(
  file: ImportFileInput,
  deps: ImportPipelineDeps
): Promise<ImportFileResult> {
  const { adapter, blobStore, workspaceId, inspectPdfPageCount, onProgress, signal } = deps;
  const classified = classifyDocumentFile(file.name, file.mimeType);
  let job = await persistJob(adapter, makeJob(workspaceId, adapter.deviceId, `Import ${file.name}`, 4), onProgress);

  if (!classified.supported) {
    const err = `Unsupported file format: "${file.name}" (${classified.extension || file.mimeType || 'unknown'}). Supported: PDF, PNG, JPG, JPEG, WebP, CSV, JSON, TXT, Markdown, ICS.`;
    job = await persistJob(
      adapter,
      {
        ...job,
        status: 'failed',
        progress_pct: 100,
        error_message: err,
        checkpoint_json: JSON.stringify({ stage: 'unsupported' })
      },
      onProgress
    );
    return { filename: file.name, status: 'unsupported', document: null, duplicateOfId: null, job, error: err };
  }

  try {
    if (signal?.aborted) throw new DOMException('Cancelled by user', 'AbortError');

    // Stage 1: Hashing (full file)
    job = await persistJob(
      adapter,
      { ...job, status: 'running', progress_pct: 15, processed_units: 1, checkpoint_json: JSON.stringify({ stage: 'hashing' }) },
      onProgress
    );
    const sha256 = await computeFullFileSha256(file.bytes);

    if (signal?.aborted) throw new DOMException('Cancelled by user', 'AbortError');

    // Stage 2: Duplicate detection
    const existing = await adapter.findDocumentBySha256(sha256, workspaceId);
    if (existing) {
      job = await persistJob(
        adapter,
        {
          ...job,
          document_id: existing.id,
          status: 'done',
          progress_pct: 100,
          processed_units: 4,
          checkpoint_json: JSON.stringify({ stage: 'duplicate', duplicateOf: existing.id, sha256 })
        },
        onProgress
      );
      return {
        filename: file.name,
        status: 'duplicate',
        document: existing,
        duplicateOfId: existing.id,
        job
      };
    }

    // Stage 3: Content-addressed binary blob storage
    job = await persistJob(
      adapter,
      { ...job, progress_pct: 45, processed_units: 2, checkpoint_json: JSON.stringify({ stage: 'storing', sha256 }) },
      onProgress
    );
    await blobStore.put(sha256, file.bytes, classified.normalizedMime);

    if (signal?.aborted) throw new DOMException('Cancelled by user', 'AbortError');

    // Stage 4: Metadata inspection (never fabricates missing fields)
    job = await persistJob(
      adapter,
      { ...job, progress_pct: 75, processed_units: 3, checkpoint_json: JSON.stringify({ stage: 'inspecting', sha256 }) },
      onProgress
    );
    let pageCount: number | null = null;
    if (classified.kind === 'pdf' && inspectPdfPageCount) {
      pageCount = await inspectPdfPageCount(file.bytes).catch(() => null);
    } else if (classified.kind === 'image') {
      pageCount = 1;
    } else if (classified.kind === 'csv' || classified.kind === 'text' || classified.kind === 'markdown') {
      const lines = countTextLines(file.bytes);
      pageCount = lines > 0 ? Math.max(1, Math.ceil(lines / 50)) : null;
    }

    const hints = detectDocumentHintsFromFilename(file.name);
    const ts = nowMs();
    const doc = await adapter.upsertDocument({
      id: generateId(),
      workspace_id: workspaceId,
      sha256,
      filename: file.name,
      mime_type: classified.normalizedMime,
      doc_kind: classified.kind,
      size_bytes: file.bytes.byteLength,
      page_count: pageCount,
      current_page: 1,
      blob_backend: blobStore.backend,
      storage_key: sha256,
      source_institution: file.sourceInstitution?.trim() || null,
      subject: file.subject?.trim() || hints.subject,
      chapter: file.chapter?.trim() || hints.chapter,
      lecture_label: file.lectureLabel?.trim() || hints.lectureLabel,
      status: 'ready',
      error_message: null,
      last_opened_at: null,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      device_id: adapter.deviceId
    });

    job = await persistJob(
      adapter,
      {
        ...job,
        document_id: doc.id,
        status: 'done',
        progress_pct: 100,
        processed_units: 4,
        checkpoint_json: JSON.stringify({ stage: 'ready', sha256, pageCount })
      },
      onProgress
    );

    return { filename: file.name, status: 'imported', document: doc, duplicateOfId: null, job };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      job = await persistJob(
        adapter,
        {
          ...job,
          status: 'cancelled',
          error_message: 'Cancelled by user.',
          checkpoint_json: JSON.stringify({ stage: 'cancelled' })
        },
        onProgress
      );
      return { filename: file.name, status: 'cancelled', document: null, duplicateOfId: null, job, error: 'Cancelled by user.' };
    }
    const message = err instanceof Error ? err.message : String(err);
    job = await persistJob(
      adapter,
      {
        ...job,
        status: 'failed',
        error_message: message,
        checkpoint_json: JSON.stringify({ stage: 'failed', error: message })
      },
      onProgress
    );
    return { filename: file.name, status: 'failed', document: null, duplicateOfId: null, job, error: message };
  }
}

export async function importDocumentsBatch(
  files: ImportFileInput[],
  deps: ImportPipelineDeps
): Promise<ImportBatchSummary> {
  const results: ImportFileResult[] = [];
  let imported = 0;
  let duplicates = 0;
  let unsupported = 0;
  let failed = 0;
  let cancelled = 0;

  for (const file of files) {
    const res = await importSingleDocument(file, deps);
    results.push(res);
    if (res.status === 'imported') imported++;
    else if (res.status === 'duplicate') duplicates++;
    else if (res.status === 'unsupported') unsupported++;
    else if (res.status === 'cancelled') cancelled++;
    else failed++;
    if (deps.signal?.aborted) break;
  }

  return {
    total: files.length,
    imported,
    duplicates,
    unsupported,
    failed,
    cancelled,
    results
  };
}

/**
 * Crash-recovery helper called on app boot or Class Notes mount:
 * converts any job left stuck in 'running' (from tab close/reload) to 'paused'
 * so the student gets an honest recoverable state.
 */
export async function recoverInterruptedJobs(adapter: DatabaseAdapter): Promise<number> {
  const running = await adapter.listProcessingJobs('running');
  for (const job of running) {
    await adapter.upsertProcessingJob({
      ...job,
      status: 'paused',
      error_message: 'Interrupted by reload or tab close. Safe to retry or remove.',
      updated_at: nowMs()
    });
  }
  return running.length;
}

/**
 * Soft-deletes a document record and removes its binary blob ONLY if no other
 * active document across any workspace references that same SHA-256 key.
 */
export async function deleteDocumentAndOrphanBlob(
  adapter: DatabaseAdapter,
  blobStore: BlobStoreAdapter,
  docId: string
): Promise<{ blobDeleted: boolean }> {
  const target = await adapter.getDocument(docId);
  if (!target) return { blobDeleted: false };

  await adapter.deleteDocument(docId);
  const allDocs = await adapter.listDocuments();
  const stillReferenced = allDocs.some((d) => d.id !== docId && d.storage_key === target.storage_key);
  if (!stillReferenced) {
    await blobStore.delete(target.storage_key);
    return { blobDeleted: true };
  }
  return { blobDeleted: false };
}

/** Safe RFC-4180-lite CSV table parser for offline preview in Class Notes. */
export function parseCsvPreview(bytes: Uint8Array, maxRows = 50): { headers: string[]; rows: string[][]; truncated: boolean } {
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length === 0) return { headers: [], rows: [], truncated: false };

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };

  const headers = splitLine(lines[0]!);
  const bodyLines = lines.slice(1);
  const rows = bodyLines.slice(0, maxRows).map(splitLine);
  return { headers, rows, truncated: bodyLines.length > maxRows };
}
