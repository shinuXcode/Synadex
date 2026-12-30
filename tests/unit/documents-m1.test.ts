import { describe, expect, it } from 'vitest';
import {
  classifyDocumentFile,
  computeFullFileSha256,
  deleteDocumentAndOrphanBlob,
  detectDocumentHintsFromFilename,
  importDocumentsBatch,
  importSingleDocument,
  parseCsvPreview,
  recoverInterruptedJobs
} from '@synadex/core/documents';
import {
  DexieAdapter,
  IndexedDbBlobStore,
  MemoryBlobStore,
  MIGRATIONS
} from '@synadex/database';
import { generateId, nowMs } from '@synadex/shared';
import { createBackupArchive, restoreBackupArchive, verifyBackupArchive } from '@synadex/sync';

describe('M1 — Smart Document Import & Content-Addressed Storage', () => {
  it('classifies supported document formats accurately and rejects unsupported ones', () => {
    expect(classifyDocumentFile('lecture05.pdf', 'application/pdf')).toMatchObject({ kind: 'pdf', supported: true });
    expect(classifyDocumentFile('board.JPG')).toMatchObject({ kind: 'image', normalizedMime: 'image/jpeg', supported: true });
    expect(classifyDocumentFile('diagram.png')).toMatchObject({ kind: 'image', supported: true });
    expect(classifyDocumentFile('photo.webp')).toMatchObject({ kind: 'image', supported: true });
    expect(classifyDocumentFile('planner.csv')).toMatchObject({ kind: 'csv', supported: true });
    expect(classifyDocumentFile('notes.md')).toMatchObject({ kind: 'markdown', supported: true });
    expect(classifyDocumentFile('questions.json')).toMatchObject({ kind: 'json', supported: true });
    expect(classifyDocumentFile('schedule.ics')).toMatchObject({ kind: 'ics', supported: true });
    expect(classifyDocumentFile('notes.txt')).toMatchObject({ kind: 'text', supported: true });
    expect(classifyDocumentFile('installer.exe', 'application/octet-stream')).toMatchObject({ kind: 'other', supported: false });
  });

  it('computes full-file SHA-256 distinguishing files with identical 64 KB prefix and length', async () => {
    const size = 80_000;
    const a = new Uint8Array(size);
    const b = new Uint8Array(size);
    a.fill(65);
    b.fill(65);
    // Differ only past the old 64 KB prefix
    b[75_000] = 66;

    const hashA = await computeFullFileSha256(a);
    const hashB = await computeFullFileSha256(b);
    expect(hashA).toMatch(/^[a-f0-9]{64}$/);
    expect(hashB).toMatch(/^[a-f0-9]{64}$/);
    expect(hashA).not.toBe(hashB);
  });

  it('suggests conservative filename metadata without fabricating or hardcoding institutions', () => {
    expect(detectDocumentHintsFromFilename('Physics_Rotational_Motion_Lecture_05_notes.pdf')).toEqual({
      subject: 'Physics',
      chapter: 'Rotational Motion',
      lectureLabel: 'Lecture 05'
    });
    expect(detectDocumentHintsFromFilename('scan_2026.pdf')).toEqual({
      subject: null,
      chapter: null,
      lectureLabel: null
    });
  });

  it('imports >2 MB PDF, image, and CSV into schema v3 with deduplication, job tracking, and orphan-safe delete', async () => {
    const db = await DexieAdapter.open(`m1_test_${generateId()}`);
    const blobStore = new MemoryBlobStore();

    const bigPdf = new Uint8Array(2_100_000);
    bigPdf.set(new TextEncoder().encode('%PDF-1.4\n'));
    bigPdf[2_000_000] = 42;

    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    const csvBytes = new TextEncoder().encode('Day,Subject,Topic\nMon,Physics,"Torque, Rotation"\nTue,Chemistry,Bonding');

    const batch = await importDocumentsBatch(
      [
        { name: 'Physics_Rotational_Motion_Lecture_05.pdf', mimeType: 'application/pdf', bytes: bigPdf },
        { name: 'duplicate-copy.pdf', mimeType: 'application/pdf', bytes: bigPdf },
        { name: 'blackboard.png', mimeType: 'image/png', bytes: pngBytes },
        { name: 'planner.csv', mimeType: 'text/csv', bytes: csvBytes },
        { name: 'archive.zip', mimeType: 'application/zip', bytes: new Uint8Array([80, 75, 3, 4]) }
      ],
      {
        adapter: db,
        blobStore,
        workspaceId: 'default',
        inspectPdfPageCount: async () => 14
      }
    );

    expect(batch.imported).toBe(3);
    expect(batch.duplicates).toBe(1);
    expect(batch.unsupported).toBe(1);
    expect(batch.failed).toBe(0);

    const docs = await db.listDocuments('default');
    expect(docs).toHaveLength(3);
    const pdfDoc = docs.find((d) => d.doc_kind === 'pdf')!;
    expect(pdfDoc.page_count).toBe(14);
    expect(pdfDoc.size_bytes).toBe(2_100_000);
    expect(pdfDoc.subject).toBe('Physics');
    expect(pdfDoc.lecture_label).toBe('Lecture 05');

    // Original binary stored strictly ONCE
    expect(await blobStore.listKeys()).toHaveLength(3);
    const fetchedPdf = await blobStore.get(pdfDoc.storage_key);
    expect(fetchedPdf?.bytes.byteLength).toBe(2_100_000);

    // Jobs persisted for all 5 attempts
    const jobs = await db.listProcessingJobs();
    expect(jobs).toHaveLength(5);

    // Backup/restore preserves v3 documents & processing_jobs alongside v2 entities
    await db.upsertEntity('tasks', 't1', JSON.stringify({ title: 'Existing task' }), 'default');
    const archive = await createBackupArchive(db);
    await verifyBackupArchive(archive);
    expect(archive.counts.documents).toBe(3);
    expect(archive.counts.processing_jobs).toBe(5);
    expect(archive.counts.entity_records).toBe(1);

    const db2 = await DexieAdapter.open(`m1_restore_${generateId()}`);
    await restoreBackupArchive(db2, archive, 'replace');
    expect(await db2.listDocuments('default')).toHaveLength(3);
    expect(await db2.listEntities('tasks', 'default')).toHaveLength(1);

    // Shared blob reference protection during delete
    const secondDoc = await db.upsertDocument({
      ...pdfDoc,
      id: generateId(),
      workspace_id: 'ws-2',
      updated_at: nowMs()
    });
    const del1 = await deleteDocumentAndOrphanBlob(db, blobStore, pdfDoc.id);
    expect(del1.blobDeleted).toBe(false);
    expect(await blobStore.has(pdfDoc.storage_key)).toBe(true);

    const del2 = await deleteDocumentAndOrphanBlob(db, blobStore, secondDoc.id);
    expect(del2.blobDeleted).toBe(true);
    expect(await blobStore.has(pdfDoc.storage_key)).toBe(false);

    await db.close();
    await db2.close();
  });

  it('recovers interrupted running jobs after simulated reload and supports cancellation', async () => {
    const db = await DexieAdapter.open(`m1_rec_${generateId()}`);
    const blobStore = new MemoryBlobStore();

    const ts = nowMs();
    await db.upsertProcessingJob({
      id: 'stuck-job',
      workspace_id: 'default',
      document_id: null,
      job_type: 'document-import',
      label: 'Interrupted.pdf',
      status: 'running',
      progress_pct: 45,
      processed_units: 2,
      total_units: 4,
      checkpoint_json: JSON.stringify({ stage: 'storing' }),
      error_message: null,
      attempts: 1,
      max_retries: 2,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      device_id: db.deviceId
    });

    const recovered = await recoverInterruptedJobs(db);
    expect(recovered).toBe(1);
    const jobs = await db.listProcessingJobs('paused');
    expect(jobs[0]?.id).toBe('stuck-job');
    expect(jobs[0]?.error_message).toMatch(/Interrupted/i);

    const ctrl = new AbortController();
    ctrl.abort();
    const cancelled = await importSingleDocument(
      { name: 'cancel.txt', mimeType: 'text/plain', bytes: new TextEncoder().encode('hi') },
      { adapter: db, blobStore, workspaceId: 'default', signal: ctrl.signal }
    );
    expect(cancelled.status).toBe('cancelled');
    expect(await db.listDocuments('default')).toHaveLength(0);

    await db.close();
  });

  it('persists binary blobs inside IndexedDbBlobStore fallback without base64 JSON', async () => {
    const store = await IndexedDbBlobStore.open();
    await store.clear();
    const data = new Uint8Array([1, 2, 3, 4, 5, 250, 255]);
    const put1 = await store.put('abc123', data, 'application/pdf');
    expect(put1.deduplicated).toBe(false);
    const put2 = await store.put('abc123', data, 'application/pdf');
    expect(put2.deduplicated).toBe(true);
    const got = await store.get('abc123');
    expect(got?.mimeType).toBe('application/pdf');
    expect(Array.from(got?.bytes ?? [])).toEqual([1, 2, 3, 4, 5, 250, 255]);
    expect(await store.estimateBytes()).toBe(7);
    await store.delete('abc123');
    expect(await store.get('abc123')).toBeNull();
  });

  it('parses quoted CSV previews cleanly and includes migration 0003_documents_and_jobs', () => {
    const csv = new TextEncoder().encode('Day,Chapter,Note\nMon,"Rotational Motion, Part 1",Revise\nTue,Optics,Solve');
    const preview = parseCsvPreview(csv, 1);
    expect(preview.headers).toEqual(['Day', 'Chapter', 'Note']);
    expect(preview.rows).toEqual([['Mon', 'Rotational Motion, Part 1', 'Revise']]);
    expect(preview.truncated).toBe(true);
    expect(MIGRATIONS.some((m) => m.version === 3 && m.name === '0003_documents_and_jobs')).toBe(true);
  });
});
