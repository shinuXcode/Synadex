import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import {
  deleteDocumentAndOrphanBlob,
  importDocumentsBatch,
  parseCsvPreview,
  recoverInterruptedJobs,
  SUPPORTED_IMPORT_ACCEPT,
  type ImportBatchSummary
} from '@synadex/core/documents';
import { openDefaultBlobStore, type BlobStoreAdapter } from '@synadex/database';
import type { DocumentKind, DocumentRecord, ProcessingJobRecord } from '@synadex/shared';
import { Badge, Button, Card, Input, ProgressBar, Select, StateEmpty, StateError, StateSuccess } from '@synadex/ui';
import { useAppStore } from '../store';

interface PdfPageProxyLike {
  getViewport(opts: { scale: number }): { width: number; height: number };
  render(opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }): { promise: Promise<void> };
  getTextContent(): Promise<{ items: Array<{ str?: string }> }>;
}

interface PdfDocProxyLike {
  numPages: number;
  getPage(n: number): Promise<PdfPageProxyLike>;
  destroy?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function inspectPdfPages(bytes: Uint8Array): Promise<number | null> {
  try {
    const pdfjs = await import('pdfjs-dist');
    const workerUrlMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
    // Pass a copy so pdf.js worker transfer cannot detach caller's Uint8Array!
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const task = pdfjs.getDocument({ data: copy });
    const doc = (await task.promise) as unknown as PdfDocProxyLike;
    const count = doc.numPages;
    doc.destroy?.();
    return count;
  } catch {
    return null;
  }
}

function kindIcon(kind: DocumentKind) {
  if (kind === 'image') return <ImageIcon size={15} strokeWidth={1.75} />;
  if (kind === 'csv') return <FileSpreadsheet size={15} strokeWidth={1.75} />;
  return <FileText size={15} strokeWidth={1.75} />;
}

export function ClassNotesPanel() {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const notifyToast = useAppStore((s) => s.notifyToast);
  const refreshStorageEstimate = useAppStore((s) => s.refreshStorageEstimate);

  const [blobStore, setBlobStore] = useState<BlobStoreAdapter | null>(null);
  const [blobBytesTotal, setBlobBytesTotal] = useState(0);
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [jobs, setJobs] = useState<ProcessingJobRecord[]>([]);
  const [recoveredCount, setRecoveredCount] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastSummary, setLastSummary] = useState<ImportBatchSummary | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Optional pre-import metadata (user never forced)
  const [tagSubject, setTagSubject] = useState('');
  const [tagChapter, setTagChapter] = useState('');
  const [tagLecture, setTagLecture] = useState('');
  const [tagInstitution, setTagInstitution] = useState('');

  // Library filters
  const [searchQ, setSearchQ] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | DocumentKind>('all');

  // Inline metadata edit
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editChapter, setEditChapter] = useState('');
  const [editLecture, setEditLecture] = useState('');
  const [editInstitution, setEditInstitution] = useState('');

  // Viewer state
  const [openDoc, setOpenDoc] = useState<DocumentRecord | null>(null);
  const [openBytes, setOpenBytes] = useState<Uint8Array | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PdfDocProxyLike | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(1.15);
  const [pdfSearch, setPdfSearch] = useState('');
  const [pdfSearchHit, setPdfSearchHit] = useState<string | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reloadAll = useCallback(async (storeOverride?: BlobStoreAdapter) => {
    if (!adapter) return;
    const [dList, jList] = await Promise.all([
      adapter.listDocuments(activeWorkspaceId),
      adapter.listProcessingJobs()
    ]);
    setDocs(dList);
    setJobs(jList.filter((j) => j.workspace_id === activeWorkspaceId));
    const bs = storeOverride ?? blobStore;
    if (bs) {
      setBlobBytesTotal(await bs.estimateBytes().catch(() => 0));
    }
  }, [adapter, activeWorkspaceId, blobStore]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!adapter) return;
      try {
        const rec = await recoverInterruptedJobs(adapter);
        if (active && rec > 0) setRecoveredCount(rec);
        const bs = await openDefaultBlobStore();
        if (!active) return;
        setBlobStore(bs);
        await reloadAll(bs);
      } catch (err) {
        if (active) setErrMsg(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      active = false;
    };
  }, [adapter, activeWorkspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clean up object URLs on image change / unmount
  useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  // Render PDF page when viewer active
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    void pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const vp = page.getViewport({ scale: zoom });
      const canvas = canvasRef.current;
      canvas.width = vp.width;
      canvas.height = vp.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      return page.render({ canvasContext: ctx, viewport: vp }).promise;
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, zoom]);

  const handleFiles = async (fileList: FileList | File[]) => {
    if (!adapter || !blobStore) {
      setErrMsg('Local document storage is not ready yet.');
      return;
    }
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setErrMsg(null);
    setImporting(true);
    setLastSummary(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const inputs = await Promise.all(
        files.map(async (f) => ({
          name: f.name,
          mimeType: f.type,
          bytes: new Uint8Array(await f.arrayBuffer()),
          subject: tagSubject || undefined,
          chapter: tagChapter || undefined,
          lectureLabel: tagLecture || undefined,
          sourceInstitution: tagInstitution || undefined
        }))
      );

      const summary = await importDocumentsBatch(inputs, {
        adapter,
        blobStore,
        workspaceId: activeWorkspaceId,
        inspectPdfPageCount: inspectPdfPages,
        signal: ctrl.signal,
        onProgress: (job) => {
          setJobs((prev) => {
            const rest = prev.filter((p) => p.id !== job.id);
            return [job, ...rest].slice(0, 50);
          });
        }
      });

      setLastSummary(summary);
      await reloadAll();
      await refreshStorageEstimate();
      notifyToast(
        `Imported ${summary.imported}, duplicates ${summary.duplicates}, failed ${summary.failed + summary.unsupported}.`,
        summary.failed + summary.unsupported > 0 && summary.imported === 0 ? 'error' : 'success'
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      abortRef.current = null;
      setImporting(false);
    }
  };

  const openDocumentOffline = async (doc: DocumentRecord) => {
    if (!adapter || !blobStore) return;
    setErrMsg(null);
    setPdfSearchHit(null);
    if (imgUrl) {
      URL.revokeObjectURL(imgUrl);
      setImgUrl(null);
    }
    if (pdfDoc) {
      pdfDoc.destroy?.();
      setPdfDoc(null);
    }

    const stored = await blobStore.get(doc.storage_key);
    if (!stored) {
      setErrMsg(`Original offline file for "${doc.filename}" is missing from ${doc.blob_backend.toUpperCase()} storage.`);
      return;
    }

    const updated = await adapter.upsertDocument({
      ...doc,
      last_opened_at: Date.now(),
      updated_at: Date.now()
    });
    setOpenDoc(updated);
    setOpenBytes(stored.bytes);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));

    if (doc.doc_kind === 'pdf') {
      try {
        const pdfjs = await import('pdfjs-dist');
        const workerUrlMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
        const copy = new Uint8Array(stored.bytes.byteLength);
        copy.set(stored.bytes);
        const loaded = (await pdfjs.getDocument({ data: copy }).promise) as unknown as PdfDocProxyLike;
        setPdfDoc(loaded);
        setPageNum(Math.max(1, Math.min(loaded.numPages, doc.current_page || 1)));
      } catch (err) {
        setErrMsg(`Failed to render PDF offline: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else if (doc.doc_kind === 'image') {
      const buf = new Uint8Array(stored.bytes.byteLength);
      buf.set(stored.bytes);
      const url = URL.createObjectURL(new Blob([buf], { type: stored.mimeType || doc.mime_type }));
      setImgUrl(url);
    }
  };

  const changePdfPage = async (next: number) => {
    if (!pdfDoc || !openDoc || !adapter) return;
    const clamped = Math.max(1, Math.min(pdfDoc.numPages, next));
    setPageNum(clamped);
    const updated = await adapter.upsertDocument({
      ...openDoc,
      current_page: clamped,
      last_opened_at: Date.now(),
      updated_at: Date.now()
    });
    setOpenDoc(updated);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  };

  const searchInsidePdf = async () => {
    if (!pdfDoc || !pdfSearch.trim()) return;
    const needle = pdfSearch.trim().toLowerCase();
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const tc = await page.getTextContent();
      const text = tc.items.map((it) => it.str ?? '').join(' ').toLowerCase();
      if (text.includes(needle)) {
        await changePdfPage(i);
        setPdfSearchHit(`Found "${pdfSearch.trim()}" on page ${i}.`);
        return;
      }
    }
    setPdfSearchHit(`No embedded text match for "${pdfSearch.trim()}". (OCR arrives in M2.)`);
  };

  const closeViewer = () => {
    if (imgUrl) {
      URL.revokeObjectURL(imgUrl);
      setImgUrl(null);
    }
    if (pdfDoc) {
      pdfDoc.destroy?.();
      setPdfDoc(null);
    }
    setOpenDoc(null);
    setOpenBytes(null);
    setPdfSearchHit(null);
  };

  const handleDeleteDoc = async (doc: DocumentRecord) => {
    if (!adapter || !blobStore) return;
    if (openDoc?.id === doc.id) closeViewer();
    const res = await deleteDocumentAndOrphanBlob(adapter, blobStore, doc.id);
    await reloadAll();
    await refreshStorageEstimate();
    notifyToast(
      res.blobDeleted ? `Deleted "${doc.filename}" and freed stored file.` : `Removed "${doc.filename}" (file kept — shared reference).`,
      'success'
    );
  };

  const startEditDoc = (doc: DocumentRecord) => {
    setEditingDocId(doc.id);
    setEditSubject(doc.subject ?? '');
    setEditChapter(doc.chapter ?? '');
    setEditLecture(doc.lecture_label ?? '');
    setEditInstitution(doc.source_institution ?? '');
  };

  const saveEditDoc = async (doc: DocumentRecord) => {
    if (!adapter) return;
    await adapter.upsertDocument({
      ...doc,
      subject: editSubject.trim() || null,
      chapter: editChapter.trim() || null,
      lecture_label: editLecture.trim() || null,
      source_institution: editInstitution.trim() || null,
      updated_at: Date.now()
    });
    setEditingDocId(null);
    await reloadAll();
    notifyToast('Document organization updated.', 'success');
  };

  const clearFinishedJobs = async () => {
    if (!adapter) return;
    const finished = jobs.filter((j) => j.status === 'done' || j.status === 'failed' || j.status === 'cancelled');
    for (const j of finished) {
      await adapter.deleteProcessingJob(j.id);
    }
    await reloadAll();
  };

  const filteredDocs = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return docs.filter((d) => {
      if (kindFilter !== 'all' && d.doc_kind !== kindFilter) return false;
      if (!q) return true;
      return `${d.filename} ${d.subject ?? ''} ${d.chapter ?? ''} ${d.lecture_label ?? ''} ${d.source_institution ?? ''} ${d.sha256}`
        .toLowerCase()
        .includes(q);
    });
  }, [docs, kindFilter, searchQ]);

  const csvPreview = useMemo(() => {
    if (!openDoc || !openBytes || openDoc.doc_kind !== 'csv') return null;
    return parseCsvPreview(openBytes, 40);
  }, [openDoc, openBytes]);

  const textPreview = useMemo(() => {
    if (!openDoc || !openBytes) return null;
    if (openDoc.doc_kind !== 'text' && openDoc.doc_kind !== 'markdown' && openDoc.doc_kind !== 'json' && openDoc.doc_kind !== 'ics') {
      return null;
    }
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(openBytes);
    return decoded.length > 25_000 ? `${decoded.slice(0, 25_000)}\n\n…(truncated preview)` : decoded;
  }, [openDoc, openBytes]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Unified Drag-and-Drop Smart Import */}
      <Card padding={18}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <div>
            <strong>Smart Document Import &amp; Class Notes</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)', marginTop: 2 }}>
              Originals stored once by full-file SHA-256 in{' '}
              <strong className="sx-mono">{blobStore?.backend.toUpperCase() ?? 'LOCAL'}</strong> ({formatBytes(blobBytesTotal)} used · 0 uploads to any server).
            </div>
          </div>
          {blobStore && <Badge tone="success">Offline Vault: {blobStore.backend.toUpperCase()}</Badge>}
        </div>

        {/* Optional Metadata Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 12 }}>
          <Input aria-label="Import subject tag" placeholder="Subject (optional)" value={tagSubject} onChange={(e) => setTagSubject(e.target.value)} />
          <Input aria-label="Import chapter tag" placeholder="Chapter (optional)" value={tagChapter} onChange={(e) => setTagChapter(e.target.value)} />
          <Input aria-label="Import lecture label" placeholder="Lecture e.g. Lecture 05 (optional)" value={tagLecture} onChange={(e) => setTagLecture(e.target.value)} />
          <Input aria-label="Import source institution" placeholder="Institution (optional)" value={tagInstitution} onChange={(e) => setTagInstitution(e.target.value)} />
        </div>

        {/* Drop Zone */}
        <div
          role="region"
          aria-label="Document upload drop zone"
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files);
          }}
          style={{
            border: `1.5px dashed ${dragActive ? 'var(--sx-accent-primary)' : 'var(--sx-border-strong)'}`,
            borderRadius: 'var(--sx-radius-md)',
            padding: '22px 16px',
            textAlign: 'center',
            background: dragActive ? 'var(--sx-bg-elevated)' : 'var(--sx-bg-canvas)',
            transition: 'border-color 150ms ease, background 150ms ease'
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={SUPPORTED_IMPORT_ACCEPT}
            aria-label="Import study documents"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.length) void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            aria-label="Import folder of study documents"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.length) void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload size={22} strokeWidth={1.6} style={{ color: 'var(--sx-accent-primary)', marginBottom: 6 }} />
          <div style={{ fontWeight: 500, fontSize: '0.92rem' }}>
            Drop lecture PDFs, images, or CSVs here
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-muted)', marginTop: 4, marginBottom: 12 }}>
            Supports PDF, PNG, JPG, JPEG, WebP, CSV, JSON, TXT, Markdown &amp; ICS · Any institution · Full-file duplicate detection
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button variant="primary" size="sm" disabled={importing} onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} strokeWidth={1.75} /> {importing ? 'Importing…' : 'Select Files'}
            </Button>
            <Button size="sm" disabled={importing} onClick={() => folderInputRef.current?.click()}>
              <FolderOpen size={14} strokeWidth={1.75} /> Import Folder
            </Button>
            {importing && (
              <Button size="sm" variant="ghost" onClick={() => abortRef.current?.abort()}>
                <X size={14} strokeWidth={1.75} /> Cancel
              </Button>
            )}
          </div>
        </div>

        {recoveredCount > 0 && (
          <div style={{ marginTop: 10 }}>
            <StateError
              title="Recovered Interrupted Jobs"
              detail={`${recoveredCount} job(s) were paused after a previous reload or tab close. No data was corrupted.`}
            />
          </div>
        )}
        {errMsg && (
          <div style={{ marginTop: 10 }}>
            <StateError title="Import / Viewer Notice" detail={errMsg} />
          </div>
        )}
        {lastSummary && (
          <div style={{ marginTop: 10 }}>
            <StateSuccess
              message={`Batch complete (${lastSummary.total} file${lastSummary.total === 1 ? '' : 's'}): ${lastSummary.imported} imported · ${lastSummary.duplicates} duplicate${lastSummary.duplicates === 1 ? '' : 's'} skipped · ${lastSummary.unsupported + lastSummary.failed} failed · ${lastSummary.cancelled} cancelled.`}
            />
          </div>
        )}
      </Card>

      {/* Persistent Processing Queue */}
      {jobs.length > 0 && (
        <Card padding={16}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <span className="sx-eyebrow">Processing Queue ({jobs.length} persisted)</span>
            <Button size="sm" variant="ghost" onClick={() => void clearFinishedJobs()}>
              Clear Finished
            </Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {jobs.slice(0, 12).map((j) => {
              let stage = '';
              if (j.checkpoint_json) {
                try {
                  stage = String((JSON.parse(j.checkpoint_json) as { stage?: string }).stage ?? '');
                } catch {
                  stage = '';
                }
              }
              return (
                <div
                  key={j.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--sx-radius-sm)',
                    border: '1px solid var(--sx-border-hairline)',
                    background: 'var(--sx-bg-canvas)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>{j.label}</span>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {stage === 'duplicate' && <Badge tone="warning">Duplicate Skipped</Badge>}
                      <Badge
                        tone={
                          j.status === 'done'
                            ? 'success'
                            : j.status === 'failed' || j.status === 'cancelled'
                              ? 'danger'
                              : j.status === 'paused'
                                ? 'warning'
                                : 'info'
                        }
                      >
                        {j.status} · {j.progress_pct}%
                      </Badge>
                    </div>
                  </div>
                  <ProgressBar value={j.progress_pct} label={`Progress for ${j.label}`} />
                  {j.error_message && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--sx-status-danger)', marginTop: 4 }}>{j.error_message}</div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Offline Document Viewer */}
      {openDoc && (
        <Card padding={16}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {kindIcon(openDoc.doc_kind)}
              <strong>{openDoc.filename}</strong>
              <Badge tone="accent">Offline</Badge>
              {openDoc.subject && <Badge>{openDoc.subject}</Badge>}
              {openDoc.chapter && <Badge>{openDoc.chapter}</Badge>}
              {openDoc.lecture_label && <Badge tone="info">{openDoc.lecture_label}</Badge>}
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              {openDoc.doc_kind === 'pdf' && pdfDoc && (
                <>
                  <Button size="sm" variant="ghost" aria-label="Previous PDF page" disabled={pageNum <= 1} onClick={() => void changePdfPage(pageNum - 1)}>
                    <ChevronLeft size={14} />
                  </Button>
                  <span className="sx-mono sx-tabular" style={{ fontSize: '0.78rem' }}>
                    Page {pageNum} / {pdfDoc.numPages}
                  </span>
                  <Button size="sm" variant="ghost" aria-label="Next PDF page" disabled={pageNum >= pdfDoc.numPages} onClick={() => void changePdfPage(pageNum + 1)}>
                    <ChevronRight size={14} />
                  </Button>
                </>
              )}
              {(openDoc.doc_kind === 'pdf' || openDoc.doc_kind === 'image') && (
                <>
                  <Button size="sm" variant="ghost" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(1))))}>
                    <ZoomOut size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.2).toFixed(1))))}>
                    <ZoomIn size={14} />
                  </Button>
                </>
              )}
              <Button size="sm" onClick={closeViewer}>
                <X size={14} /> Close
              </Button>
            </div>
          </div>

          {openDoc.doc_kind === 'pdf' && pdfDoc && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
              <Input
                aria-label="Search Class Notes PDF text"
                placeholder="Search embedded PDF text…"
                value={pdfSearch}
                onChange={(e) => setPdfSearch(e.target.value)}
                style={{ maxWidth: 260 }}
              />
              <Button size="sm" onClick={() => void searchInsidePdf()}>
                <Search size={14} /> Find
              </Button>
              {pdfSearchHit && <span className="sx-mono" style={{ fontSize: '0.74rem', color: 'var(--sx-text-secondary)' }}>{pdfSearchHit}</span>}
            </div>
          )}

          {openDoc.doc_kind === 'pdf' && (
            <div style={{ overflowX: 'auto', textAlign: 'center', padding: 10, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-sm)' }}>
              <canvas
                ref={canvasRef}
                aria-label={`Class Notes PDF page ${pageNum}`}
                style={{ maxWidth: '100%', height: 'auto', borderRadius: 4, border: '1px solid var(--sx-border-hairline)' }}
              />
            </div>
          )}

          {openDoc.doc_kind === 'image' && imgUrl && (
            <div style={{ overflowX: 'auto', textAlign: 'center', padding: 10, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-sm)' }}>
              <img
                src={imgUrl}
                alt={openDoc.filename}
                style={{ maxWidth: `${Math.round(zoom * 85)}%`, height: 'auto', borderRadius: 4, border: '1px solid var(--sx-border-hairline)' }}
              />
            </div>
          )}

          {openDoc.doc_kind === 'csv' && csvPreview && (
            <div style={{ overflowX: 'auto' }}>
              <table className="sx-table" aria-label={`CSV preview for ${openDoc.filename}`}>
                <thead>
                  <tr>{csvPreview.headers.map((h, i) => <th key={i}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {csvPreview.rows.map((row, ri) => (
                    <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
                  ))}
                </tbody>
              </table>
              {csvPreview.truncated && (
                <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginTop: 6 }}>
                  Showing first 40 rows offline.
                </div>
              )}
            </div>
          )}

          {textPreview !== null && (
            <pre
              className="sx-mono"
              style={{
                margin: 0,
                padding: 12,
                fontSize: '0.78rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                maxHeight: 380,
                overflowY: 'auto',
                background: 'var(--sx-bg-canvas)',
                border: '1px solid var(--sx-border-hairline)',
                borderRadius: 'var(--sx-radius-sm)'
              }}
            >
              {textPreview}
            </pre>
          )}
        </Card>
      )}

      {/* Class Notes Document Library */}
      <Card padding={16}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <span className="sx-eyebrow">Class Notes Library ({filteredDocs.length} / {docs.length})</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Input
              aria-label="Search Class Notes documents"
              placeholder="Search filename, chapter, lecture…"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              style={{ maxWidth: 240 }}
            />
            <Select aria-label="Filter document type" value={kindFilter} onChange={(e) => setKindFilter(e.target.value as 'all' | DocumentKind)}>
              <option value="all">All Types</option>
              <option value="pdf">PDF</option>
              <option value="image">Image</option>
              <option value="csv">CSV</option>
              <option value="markdown">Markdown</option>
              <option value="text">Text</option>
              <option value="json">JSON</option>
              <option value="ics">ICS</option>
            </Select>
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <StateEmpty
            title="No Class Notes imported yet"
            description="Drop a lecture PDF, handwritten image, or CSV above. Synadex stores the untouched original offline with full-file SHA-256 deduplication."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredDocs.map((d) => {
              const isEditing = editingDocId === d.id;
              return (
                <div
                  key={d.id}
                  style={{
                    padding: 12,
                    borderRadius: 'var(--sx-radius-md)',
                    border: '1px solid var(--sx-border-hairline)',
                    background: 'var(--sx-bg-canvas)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
                      {kindIcon(d.doc_kind)}
                      <strong>{d.filename}</strong>
                      <Badge>{d.doc_kind.toUpperCase()}</Badge>
                      <Badge tone="info">{formatBytes(d.size_bytes)}</Badge>
                      {d.page_count !== null && (
                        <Badge tone="success">
                          {d.doc_kind === 'pdf' ? `Page ${d.current_page}/${d.page_count}` : `${d.page_count} unit${d.page_count === 1 ? '' : 's'}`}
                        </Badge>
                      )}
                      {d.subject && <Badge>{d.subject}</Badge>}
                      {d.chapter && <Badge>{d.chapter}</Badge>}
                      {d.lecture_label && <Badge tone="accent">{d.lecture_label}</Badge>}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <Button size="sm" variant="primary" aria-label={`Open ${d.filename} offline`} onClick={() => void openDocumentOffline(d)}>
                        Open Offline
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Edit metadata for ${d.filename}`} onClick={() => startEditDoc(d)}>
                        <Pencil size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${d.filename}`} onClick={() => void handleDeleteDoc(d)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                  <div className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)', marginTop: 6 }}>
                    sha256: {d.sha256.slice(0, 16)}… · store: {d.blob_backend.toUpperCase()}
                    {d.source_institution ? ` · ${d.source_institution}` : ''}
                  </div>

                  {isEditing && (
                    <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6 }}>
                      <Input aria-label="Edit subject" placeholder="Subject" value={editSubject} onChange={(e) => setEditSubject(e.target.value)} />
                      <Input aria-label="Edit chapter" placeholder="Chapter" value={editChapter} onChange={(e) => setEditChapter(e.target.value)} />
                      <Input aria-label="Edit lecture" placeholder="Lecture" value={editLecture} onChange={(e) => setEditLecture(e.target.value)} />
                      <Input aria-label="Edit institution" placeholder="Institution" value={editInstitution} onChange={(e) => setEditInstitution(e.target.value)} />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button size="sm" variant="primary" onClick={() => void saveEditDoc(d)}>Save</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingDocId(null)}>Cancel</Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
