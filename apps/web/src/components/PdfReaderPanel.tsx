import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Search, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import { computeFullFileSha256 } from '@synadex/core/documents';
import { openDefaultBlobStore } from '@synadex/database';
import { Badge, Button, Card, Input, StateEmpty, StateError, StateSuccess } from '@synadex/ui';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

interface PdfMetaRecord {
  hash: string;
  name: string;
  totalPages: number;
  currentPage: number;
  sizeBytes: number;
  lastOpenedAt: string;
  storedInBlob?: boolean;
  dataUrl?: string; // legacy <= 1.5 MB inline fallback for pre-M1 entries
}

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

export function PdfReaderPanel() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const metaCol = useEntityCollection<PdfMetaRecord>('library_pdf_meta', false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pdfDoc, setPdfDoc] = useState<PdfDocProxyLike | null>(null);
  const [activeHash, setActiveHash] = useState<string | null>(null);
  const [docName, setDocName] = useState<string>('');
  const [pageNum, setPageNum] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoom, setZoom] = useState(1.2);
  const [err, setErr] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [searchHit, setSearchHit] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const openPdfBytes = async (bytes: Uint8Array, name: string, hash: string, persistDataUrl?: string) => {
    setLoading(true);
    setErr(null);
    setSearchHit(null);
    try {
      const pdfjs = await import('pdfjs-dist');
      const workerUrlMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
      const task = pdfjs.getDocument({ data: bytes });
      const loaded = (await task.promise) as unknown as PdfDocProxyLike;

      const existing = metaCol.items.find((m) => m.data.hash === hash)?.data;
      const startPage = Math.max(1, Math.min(loaded.numPages, existing?.currentPage ?? 1));

      setPdfDoc(loaded);
      setActiveHash(hash);
      setDocName(name);
      setTotalPages(loaded.numPages);
      setPageNum(startPage);

      await metaCol.upsert(
        {
          hash,
          name,
          totalPages: loaded.numPages,
          currentPage: startPage,
          sizeBytes: bytes.byteLength,
          lastOpenedAt: new Date().toISOString(),
          storedInBlob: true,
          dataUrl: persistDataUrl ?? existing?.dataUrl
        },
        hash
      );
      notifyToast(`Opened "${name}" (${loaded.numPages} page${loaded.numPages === 1 ? '' : 's'}).`, 'success');
    } catch (e) {
      setErr(`Could not render PDF: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const hex = await computeFullFileSha256(bytes);
    const bs = await openDefaultBlobStore();
    await bs.put(hex, bytes, file.type || 'application/pdf');
    await openPdfBytes(bytes, file.name, hex);
  };

  const reopenSaved = async (rec: PdfMetaRecord) => {
    try {
      const bs = await openDefaultBlobStore();
      const stored = await bs.get(rec.hash);
      if (stored) {
        await openPdfBytes(stored.bytes, rec.name, rec.hash, rec.dataUrl);
        return;
      }
    } catch {
      // Fall back to legacy inline dataUrl if present.
    }
    if (!rec.dataUrl) {
      notifyToast('Stored binary not found — re-open the local PDF file to restore your saved page.', 'error');
      return;
    }
    const base64 = rec.dataUrl.split(',')[1] ?? '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    await openPdfBytes(bytes, rec.name, rec.hash, rec.dataUrl);
  };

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

  const changePage = (next: number) => {
    if (!pdfDoc || !activeHash) return;
    const clamped = Math.max(1, Math.min(totalPages, next));
    setPageNum(clamped);
    const existing = metaCol.items.find((m) => m.data.hash === activeHash)?.data;
    if (existing) {
      void metaCol.upsert({ ...existing, currentPage: clamped, lastOpenedAt: new Date().toISOString() }, activeHash);
    }
  };

  const searchText = async () => {
    if (!pdfDoc || !searchQ.trim()) return;
    const needle = searchQ.trim().toLowerCase();
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const tc = await page.getTextContent();
      const text = tc.items.map((it) => it.str ?? '').join(' ').toLowerCase();
      if (text.includes(needle)) {
        changePage(i);
        setSearchHit(`Found "${searchQ.trim()}" on page ${i}.`);
        return;
      }
    }
    setSearchHit(`No match for "${searchQ.trim()}".`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card padding={16}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input ref={fileRef} type="file" accept=".pdf,application/pdf" aria-label="Upload PDF file" style={{ display: 'none' }} onChange={(e) => void handleFile(e.target.files?.[0])} />
            <Button variant="primary" size="sm" onClick={() => fileRef.current?.click()} disabled={loading}>
              <Upload size={14} strokeWidth={1.75} /> {loading ? 'Loading PDF…' : 'Open Local PDF'}
            </Button>
            {docName && <Badge tone="accent">{docName}</Badge>}
            <span className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
              100% offline via pdfjs-dist (0 network uploads)
            </span>
          </div>
          {pdfDoc && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <Button size="sm" variant="ghost" aria-label="Previous page" disabled={pageNum <= 1} onClick={() => changePage(pageNum - 1)}><ChevronLeft size={14} /></Button>
              <span className="sx-mono sx-tabular" style={{ fontSize: '0.78rem' }}>Page {pageNum} / {totalPages}</span>
              <Button size="sm" variant="ghost" aria-label="Next page" disabled={pageNum >= totalPages} onClick={() => changePage(pageNum + 1)}><ChevronRight size={14} /></Button>
              <Button size="sm" variant="ghost" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(1))))}><ZoomOut size={14} /></Button>
              <Button size="sm" variant="ghost" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(1))))}><ZoomIn size={14} /></Button>
            </div>
          )}
        </div>
        {pdfDoc && (
          <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Input aria-label="Search PDF text" placeholder="Find text inside PDF…" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} style={{ maxWidth: 260 }} />
            <Button size="sm" onClick={() => void searchText()}><Search size={14} strokeWidth={1.75} /> Find</Button>
            {searchHit && <span className="sx-mono" style={{ fontSize: '0.74rem', color: 'var(--sx-text-secondary)' }}>{searchHit}</span>}
          </div>
        )}
        {err && <div style={{ marginTop: 10 }}><StateError title="PDF Reader Error" detail={err} /></div>}
      </Card>

      {pdfDoc ? (
        <Card padding={14} style={{ overflowX: 'auto', textAlign: 'center', background: 'var(--sx-bg-canvas)' }}>
          <canvas ref={canvasRef} aria-label={`PDF page ${pageNum} of ${totalPages}`} style={{ maxWidth: '100%', height: 'auto', borderRadius: 4, border: '1px solid var(--sx-border-hairline)' }} />
        </Card>
      ) : (
        <StateEmpty title="No PDF open" description="Choose any local PDF file above. Original files are stored offline via content-addressed OPFS/IndexedDB with full-file SHA-256 deduplication and autosaved page progress." />
      )}

      {metaCol.items.length > 0 && (
        <Card padding={14}>
          <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Recent PDFs &amp; Saved Reading Progress ({metaCol.items.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {metaCol.items.map((m) => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
                  <FileText size={14} strokeWidth={1.75} />
                  <strong>{m.data.name}</strong>
                  <Badge tone="info">Saved: Page {m.data.currentPage}/{m.data.totalPages}</Badge>
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button size="sm" onClick={() => void reopenSaved(m.data)}>Resume Page {m.data.currentPage}</Button>
                  <Button size="sm" variant="ghost" onClick={() => void metaCol.remove(m.id)}>Remove</Button>
                </div>
              </div>
            ))}
          </div>
          {activeHash && <div style={{ marginTop: 8 }}><StateSuccess message={`Reading progress autosaved at page ${pageNum}.`} /></div>}
        </Card>
      )}
    </div>
  );
}
