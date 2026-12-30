import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  Layers,
  Play,
  Save,
  ScanText,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { computeFullFileSha256 } from '@synadex/core/documents';
import {
  applyUserPageCorrection,
  assessImageQuality,
  bandsToPageRegions,
  classifyPageContentKind,
  createModelRecord,
  detectMathExpressions,
  isLocalhostOllamaUrl,
  listOcrPagesForDocument,
  OCR_MODELS_COLLECTION,
  preprocessImageBuffer,
  recognizePageWithLocalOllama,
  reconstructPdfTextRegions,
  runDocumentOcrJob,
  scorePageConfidence,
  segmentBinaryPage,
  type DocumentPageOcrRecord,
  type InstalledOcrModelRecord,
  type PageRegionKind,
  type PageTextRun
} from '@synadex/core/ocr';
import { openDefaultBlobStore, type BlobStoreAdapter } from '@synadex/database';
import type { DocumentRecord } from '@synadex/shared';
import {
  Badge,
  Button,
  Card,
  Input,
  ProgressBar,
  Select,
  StateEmpty,
  StateError,
  StateSuccess,
  Switch
} from '@synadex/ui';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

interface PdfTextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

interface PdfPageProxyLike {
  getViewport(opts: { scale: number }): { width: number; height: number };
  render(opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }): { promise: Promise<void> };
  getTextContent(): Promise<{ items: PdfTextItemLike[] }>;
}

interface PdfDocProxyLike {
  numPages: number;
  getPage(n: number): Promise<PdfPageProxyLike>;
  destroy?: () => void;
}

const REGION_COLORS: Record<PageRegionKind, string> = {
  heading: '#e4a348',
  text: '#74b3a6',
  math: '#8ab4f8',
  diagram: '#c7a4ff',
  table: '#62c58f',
  uncertain: '#eb7a6e'
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function loadHtmlImage(bytes: Uint8Array, mimeType: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: mimeType }));
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image bytes.'));
    };
    img.src = url;
  });
}

function canvasToBase64Png(canvas: HTMLCanvasElement): string {
  const dataUrl = canvas.toDataURL('image/png');
  return dataUrl.split(',')[1] ?? '';
}

export function OcrPanel() {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const notifyToast = useAppStore((s) => s.notifyToast);
  const refreshStorageEstimate = useAppStore((s) => s.refreshStorageEstimate);

  const modelsCol = useEntityCollection<InstalledOcrModelRecord>(OCR_MODELS_COLLECTION, false);

  const [blobStore, setBlobStore] = useState<BlobStoreAdapter | null>(null);
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [pages, setPages] = useState<DocumentPageOcrRecord[]>([]);
  const [activePageNum, setActivePageNum] = useState<number>(1);
  const [editText, setEditText] = useState('');

  // Processing state
  const [running, setRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Preview options
  const [showPreprocessed, setShowPreprocessed] = useState(false);
  const [useThreshold, setUseThreshold] = useState(true);
  const [useDenoise, setUseDenoise] = useState(false);
  const [showRegions, setShowRegions] = useState(true);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  // Optional localhost Ollama vision settings
  const [ollamaUrl, setOllamaUrl] = useState('http://127.0.0.1:11434');
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaSelected, setOllamaSelected] = useState('');
  const [useOllamaForScanned, setUseOllamaForScanned] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState<string | null>(null);

  // Optional local model file import
  const [modelLicense, setModelLicense] = useState('Apache-2.0 / User-verified');
  const modelFileRef = useRef<HTMLInputElement>(null);

  const selectedDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) ?? null,
    [docs, selectedDocId]
  );

  const activePage = useMemo(
    () => pages.find((p) => p.pageNumber === activePageNum) ?? pages[0] ?? null,
    [pages, activePageNum]
  );

  const loadDocs = useCallback(async () => {
    if (!adapter) return;
    const all = await adapter.listDocuments(activeWorkspaceId);
    const eligible = all.filter((d) => d.doc_kind === 'pdf' || d.doc_kind === 'image');
    setDocs(eligible);
    if (!selectedDocId && eligible[0]) setSelectedDocId(eligible[0].id);
  }, [adapter, activeWorkspaceId, selectedDocId]);

  const loadPages = useCallback(async (docId: string) => {
    if (!adapter || !docId) {
      setPages([]);
      return;
    }
    const list = await listOcrPagesForDocument(adapter, docId, activeWorkspaceId);
    setPages(list);
    if (list[0]) {
      setActivePageNum((prev) => (list.some((p) => p.pageNumber === prev) ? prev : list[0]!.pageNumber));
    }
  }, [adapter, activeWorkspaceId]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const bs = await openDefaultBlobStore();
        if (active) setBlobStore(bs);
      } catch (err) {
        if (active) setErrMsg(err instanceof Error ? err.message : String(err));
      }
      await loadDocs();
    })();
    return () => {
      active = false;
    };
  }, [loadDocs]);

  useEffect(() => {
    if (selectedDocId) void loadPages(selectedDocId);
  }, [selectedDocId, loadPages]);

  useEffect(() => {
    if (activePage) {
      setEditText(activePage.correctedText ?? activePage.rawText);
    } else {
      setEditText('');
    }
  }, [activePage]);

  // Render active page preview (original or non-destructive preprocessed copy)
  useEffect(() => {
    if (!selectedDoc || !activePage || !blobStore || !previewCanvasRef.current) return;
    let cancelled = false;

    void (async () => {
      const stored = await blobStore.get(selectedDoc.storage_key);
      if (!stored || cancelled || !previewCanvasRef.current) return;

      const canvas = previewCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (selectedDoc.doc_kind === 'pdf') {
        const pdfjs = await import('pdfjs-dist');
        const workerUrlMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
        const copy = new Uint8Array(stored.bytes.byteLength);
        copy.set(stored.bytes);
        const pdf = (await pdfjs.getDocument({ data: copy }).promise) as unknown as PdfDocProxyLike;
        const page = await pdf.getPage(Math.max(1, Math.min(pdf.numPages, activePage.pageNumber)));
        const vp = page.getViewport({ scale: 1.0 });
        canvas.width = vp.width;
        canvas.height = vp.height;
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        pdf.destroy?.();
      } else {
        const img = await loadHtmlImage(stored.bytes, stored.mimeType || selectedDoc.mime_type);
        if (cancelled) return;
        const scale = Math.min(1, 900 / Math.max(1, img.width));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }

      if (!cancelled && showPreprocessed) {
        const raw = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pre = preprocessImageBuffer(
          { width: raw.width, height: raw.height, data: raw.data },
          { stretchContrast: true, denoise: useDenoise, adaptiveThreshold: useThreshold }
        );
        ctx.putImageData(new ImageData(new Uint8ClampedArray(pre.rgba), pre.width, pre.height), 0, 0);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedDoc, activePage?.pageNumber, blobStore, showPreprocessed, useThreshold, useDenoise]); // eslint-disable-line react-hooks/exhaustive-deps

  const runExtraction = async () => {
    if (!adapter || !blobStore || !selectedDoc) return;
    setErrMsg(null);
    setStatusMsg(null);
    setRunning(true);
    setProgressPct(0);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    let loadedPdf: PdfDocProxyLike | null = null;
    try {
      const stored = await blobStore.get(selectedDoc.storage_key);
      if (!stored) {
        throw new Error(`Stored file for "${selectedDoc.filename}" could not be read from ${selectedDoc.blob_backend}.`);
      }

      if (selectedDoc.doc_kind === 'pdf') {
        const pdfjs = await import('pdfjs-dist');
        const workerUrlMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
        const copy = new Uint8Array(stored.bytes.byteLength);
        copy.set(stored.bytes);
        loadedPdf = (await pdfjs.getDocument({ data: copy }).promise) as unknown as PdfDocProxyLike;
      }

      const totalPages = loadedPdf ? loadedPdf.numPages : 1;
      const offscreen = document.createElement('canvas');
      const offCtx = offscreen.getContext('2d');

      const result = await runDocumentOcrJob({
        adapter,
        document: selectedDoc,
        workspaceId: activeWorkspaceId,
        totalPages,
        signal: ctrl.signal,
        onPageDone: (pageRec, done, total) => {
          setProgressPct(Math.round((done / total) * 100));
          setProgressLabel(`Processed page ${done} / ${total} (${pageRec.contentKind}, ${pageRec.engine})`);
          setPages((prev) => {
            const rest = prev.filter((p) => p.pageNumber !== pageRec.pageNumber);
            return [...rest, pageRec].sort((a, b) => a.pageNumber - b.pageNumber);
          });
        },
        extractPage: async (pageNumber): Promise<DocumentPageOcrRecord> => {
          let width = 800;
          let height = 1000;
          let embeddedText = '';
          let embeddedRegions: DocumentPageOcrRecord['regions'] = [];
          let quality = null;
          let segmentedBands: ReturnType<typeof segmentBinaryPage> = [];

          if (loadedPdf) {
            const page = await loadedPdf.getPage(pageNumber);
            const vp = page.getViewport({ scale: 1.0 });
            width = vp.width;
            height = vp.height;

            // Stage 1: ALWAYS try embedded PDF text layer first!
            const tc = await page.getTextContent();
            const runs: PageTextRun[] = tc.items
              .filter((it) => typeof it.str === 'string' && it.str.trim().length > 0)
              .map((it) => ({
                str: it.str ?? '',
                x: it.transform?.[4] ?? 0,
                y: it.transform?.[5] ?? 0,
                width: it.width ?? 0,
                height: Math.max(8, Math.abs(it.height ?? it.transform?.[3] ?? 12))
              }));
            const reconstructed = reconstructPdfTextRegions(runs, vp.width, vp.height);
            embeddedText = reconstructed.text;
            embeddedRegions = reconstructed.regions;

            // Render offscreen copy (never degrades original PDF) to inspect quality & ink
            if (offCtx) {
              const rScale = Math.min(1.0, 900 / Math.max(1, vp.width));
              const rvp = page.getViewport({ scale: rScale });
              offscreen.width = Math.max(1, Math.round(rvp.width));
              offscreen.height = Math.max(1, Math.round(rvp.height));
              await page.render({ canvasContext: offCtx, viewport: rvp }).promise;
              const imgData = offCtx.getImageData(0, 0, offscreen.width, offscreen.height);
              quality = assessImageQuality({ width: imgData.width, height: imgData.height, data: imgData.data });
              if (embeddedText.length < 40) {
                const pre = preprocessImageBuffer(
                  { width: imgData.width, height: imgData.height, data: imgData.data },
                  { stretchContrast: true, denoise: useDenoise, adaptiveThreshold: true }
                );
                segmentedBands = segmentBinaryPage(pre.binary, pre.width, pre.height);
              }
            }
          } else {
            const img = await loadHtmlImage(stored.bytes, stored.mimeType || selectedDoc.mime_type);
            const scale = Math.min(1.0, 1000 / Math.max(1, img.width));
            width = Math.max(1, Math.round(img.width * scale));
            height = Math.max(1, Math.round(img.height * scale));
            if (offCtx) {
              offscreen.width = width;
              offscreen.height = height;
              offCtx.drawImage(img, 0, 0, width, height);
              const imgData = offCtx.getImageData(0, 0, width, height);
              quality = assessImageQuality({ width: imgData.width, height: imgData.height, data: imgData.data });
              const pre = preprocessImageBuffer(
                { width: imgData.width, height: imgData.height, data: imgData.data },
                { stretchContrast: true, denoise: useDenoise, adaptiveThreshold: true }
              );
              segmentedBands = segmentBinaryPage(pre.binary, pre.width, pre.height);
            }
          }

          const contentKind = classifyPageContentKind(embeddedText.length, quality);
          let finalText = embeddedText;
          let engine: DocumentPageOcrRecord['engine'] = embeddedText.length >= 20 ? 'pdf-embedded' : 'none';
          let modelVersion: string | null = embeddedText.length >= 20 ? 'pdfjs-text-layer' : null;
          const regions = embeddedRegions.length > 0 ? embeddedRegions : bandsToPageRegions(segmentedBands);

          // Optional localhost-only Ollama vision OCR for scanned/handwritten pages when explicitly enabled
          if (
            engine === 'none' &&
            useOllamaForScanned &&
            ollamaSelected &&
            offCtx &&
            contentKind !== 'blank'
          ) {
            try {
              const imgData = offCtx.getImageData(0, 0, offscreen.width, offscreen.height);
              const pre = preprocessImageBuffer(
                { width: imgData.width, height: imgData.height, data: imgData.data },
                { stretchContrast: true, denoise: useDenoise, adaptiveThreshold: false }
              );
              offCtx.putImageData(new ImageData(new Uint8ClampedArray(pre.rgba), pre.width, pre.height), 0, 0);
              const b64 = canvasToBase64Png(offscreen);
              const visionRes = await recognizePageWithLocalOllama({
                baseUrl: ollamaUrl,
                model: ollamaSelected,
                imageBase64Png: b64,
                signal: ctrl.signal
              });
              if (visionRes.text) {
                finalText = visionRes.text;
                engine = 'ollama-vision';
                modelVersion = visionRes.modelVersion;
              }
            } catch (visionErr) {
              if (visionErr instanceof DOMException && visionErr.name === 'AbortError') throw visionErr;
              // Keep honest 'needs-model' status if Ollama fails
            }
          }

          const mathExpressions = detectMathExpressions(finalText);
          const scored = scorePageConfidence({
            engine,
            text: finalText,
            quality,
            mathCount: mathExpressions.length
          });

          const status: DocumentPageOcrRecord['status'] =
            engine === 'none'
              ? contentKind === 'blank'
                ? 'extracted'
                : 'needs-model'
              : scored.band === 'low'
                ? 'low-confidence'
                : 'extracted';

          return {
            documentId: selectedDoc.id,
            pageNumber,
            width,
            height,
            orientation: width >= height ? 'landscape' : 'portrait',
            contentKind,
            engine,
            rawText: finalText,
            correctedText: null,
            mathExpressions,
            regions,
            quality,
            confidence: scored.confidence,
            confidenceBand: scored.band,
            confidenceReasons: scored.reasons,
            status,
            modelVersion,
            updatedAt: new Date().toISOString()
          };
        }
      });

      await refreshStorageEstimate();
      if (result.status === 'done') {
        const embeddedCount = result.pages.filter((p) => p.engine === 'pdf-embedded').length;
        const needsModel = result.pages.filter((p) => p.status === 'needs-model').length;
        setStatusMsg(
          `Extracted ${result.pages.length} page(s): ${embeddedCount} via embedded PDF text · ${needsModel} need local OCR/vision model or manual review.`
        );
        if (result.pages[0]) setActivePageNum(result.pages[0].pageNumber);
        notifyToast(`OCR inspection complete (${result.pages.length} page(s)).`, 'success');
      } else if (result.status === 'cancelled') {
        setStatusMsg(`Cancelled after ${result.pages.length} page(s). Completed pages remain saved.`);
      } else {
        setErrMsg(result.error ?? 'OCR extraction failed.');
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      loadedPdf?.destroy?.();
      abortRef.current = null;
      setRunning(false);
    }
  };

  const handleSaveCorrection = async (markVerified: boolean) => {
    if (!adapter || !activePage) return;
    const updated = await applyUserPageCorrection(adapter, activePage, activeWorkspaceId, {
      correctedText: editText,
      markVerified
    });
    setPages((prev) => prev.map((p) => (p.pageNumber === updated.pageNumber ? updated : p)));
    notifyToast(markVerified ? `Page ${updated.pageNumber} marked verified.` : `Correction saved for page ${updated.pageNumber}.`, 'success');
  };

  const updateRegionText = async (regionId: string, nextText: string, verify = false) => {
    if (!adapter || !activePage) return;
    const nextRegions = activePage.regions.map((r) =>
      r.id === regionId
        ? {
            ...r,
            text: nextText,
            userCorrected: true,
            verifiedByUser: verify ? true : r.verifiedByUser,
            confidence: verify ? 1 : r.confidence
          }
        : r
    );
    const updated = await applyUserPageCorrection(adapter, activePage, activeWorkspaceId, {
      regions: nextRegions
    });
    setPages((prev) => prev.map((p) => (p.pageNumber === updated.pageNumber ? updated : p)));
  };

  const testLocalOllama = async () => {
    if (!isLocalhostOllamaUrl(ollamaUrl)) {
      setOllamaStatus('Blocked: only localhost / 127.0.0.1 URLs are permitted.');
      return;
    }
    setOllamaStatus('Checking local Ollama daemon…');
    try {
      const res = await fetch(`${ollamaUrl.replace(/\/+$/, '')}/api/tags`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { models?: Array<{ name: string }> };
      const names = (data.models ?? []).map((m) => m.name);
      setOllamaModels(names);
      if (names[0] && !ollamaSelected) setOllamaSelected(names[0]);
      setOllamaStatus(
        names.length > 0
          ? `Connected: ${names.length} local model(s) installed (choose a vision model like llava / qwen2.5-vl / minicpm-v).`
          : 'Ollama reachable, zero models installed yet.'
      );
    } catch (err) {
      setOllamaModels([]);
      setOllamaStatus(`Not reachable (${err instanceof Error ? err.message : String(err)}). Core embedded-PDF & manual review work without Ollama.`);
    }
  };

  const handleImportModelFile = async (file: File | undefined) => {
    if (!file || !blobStore) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = await computeFullFileSha256(bytes);
    await blobStore.put(hash, bytes, file.type || 'application/octet-stream');
    const rec = createModelRecord({
      name: file.name,
      kind: file.name.toLowerCase().includes('math') ? 'math-latex' : file.name.toLowerCase().includes('hand') ? 'handwriting' : 'ocr-text',
      source: 'local-file',
      storageKey: hash,
      sizeBytes: bytes.byteLength,
      license: modelLicense,
      notes: 'Imported locally into content-addressed storage. Requires matching optional browser runtime plugin.'
    });
    await modelsCol.upsert(rec, rec.id);
    notifyToast(`Imported local model pack "${file.name}" (${formatBytes(bytes.byteLength)}).`, 'success');
  };

  const removeModelPack = async (id: string, model: InstalledOcrModelRecord) => {
    await modelsCol.remove(id);
    if (model.storageKey && blobStore) {
      const stillUsed = modelsCol.items.some((m) => m.id !== id && m.data.storageKey === model.storageKey);
      if (!stillUsed) await blobStore.delete(model.storageKey);
    }
    notifyToast(`Removed model pack "${model.name}".`, 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header & Document Picker */}
      <Card padding={18}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <strong>Offline OCR, Segmentation &amp; Review (M2)</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)', marginTop: 2 }}>
              Extracts embedded PDF text first · Preprocesses non-destructively · Segments regions · Never fabricates unreadable handwriting.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Badge tone="success">PDF Text: Built-in</Badge>
            <Badge tone="success">Preprocessor: Built-in</Badge>
            <Badge tone={ollamaSelected && useOllamaForScanned ? 'accent' : 'neutral'}>
              Vision OCR: {ollamaSelected && useOllamaForScanned ? ollamaSelected : 'Optional'}
            </Badge>
          </div>
        </div>

        {docs.length === 0 ? (
          <StateEmpty
            title="No PDF or Image documents yet"
            description="Import a lecture PDF or handwritten image inside the Class Notes tab first, then return here to extract and review text."
          />
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Select
              aria-label="Select document for OCR"
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              style={{ minWidth: 240, maxWidth: 380 }}
            >
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename} ({d.doc_kind.toUpperCase()}{d.page_count ? ` · ${d.page_count}p` : ''})
                </option>
              ))}
            </Select>
            <Button variant="primary" size="sm" disabled={running || !selectedDoc} onClick={() => void runExtraction()}>
              <Play size={14} strokeWidth={1.75} /> {running ? 'Extracting…' : 'Extract & Segment All Pages'}
            </Button>
            {running && (
              <Button size="sm" variant="ghost" onClick={() => abortRef.current?.abort()}>
                <X size={14} /> Cancel
              </Button>
            )}
          </div>
        )}

        {running && (
          <div style={{ marginTop: 10 }}>
            <ProgressBar value={progressPct} label="OCR extraction progress" />
            <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginTop: 4 }}>
              {progressLabel || 'Starting extraction…'}
            </div>
          </div>
        )}
        {statusMsg && <div style={{ marginTop: 10 }}><StateSuccess message={statusMsg} /></div>}
        {errMsg && <div style={{ marginTop: 10 }}><StateError title="OCR Notice" detail={errMsg} /></div>}
      </Card>

      {/* Page Selector Strip + Side-by-side Correction Interface */}
      {pages.length > 0 && activePage && (
        <Card padding={16}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
            <span className="sx-eyebrow" style={{ marginRight: 6 }}>Pages ({pages.length}):</span>
            {pages.map((p) => {
              const active = p.pageNumber === activePage.pageNumber;
              return (
                <Button
                  key={p.pageNumber}
                  size="sm"
                  variant={active ? 'primary' : 'secondary'}
                  onClick={() => setActivePageNum(p.pageNumber)}
                >
                  P{p.pageNumber} · {p.status === 'verified' ? '✓' : p.confidenceBand === 'none' ? '?' : `${Math.round(p.confidence * 100)}%`}
                </Button>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, alignItems: 'start' }}>
            {/* Left: Original / Preprocessed Preview + Region Boxes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                <Switch checked={showPreprocessed} onChange={setShowPreprocessed} label="Preprocessed preview" />
                {showPreprocessed && <Switch checked={useThreshold} onChange={setUseThreshold} label="Adaptive threshold" />}
                {showPreprocessed && <Switch checked={useDenoise} onChange={setUseDenoise} label="Denoise 3×3" />}
                <Switch checked={showRegions} onChange={setShowRegions} label="Region boxes" />
              </div>
              <div
                style={{
                  position: 'relative',
                  background: 'var(--sx-bg-canvas)',
                  border: '1px solid var(--sx-border-hairline)',
                  borderRadius: 'var(--sx-radius-sm)',
                  overflow: 'hidden'
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  aria-label={`OCR page preview ${activePage.pageNumber}`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
                {showRegions && activePage.regions.map((r) => (
                  <div
                    key={r.id}
                    title={`${r.kind}: ${r.text ? r.text.slice(0, 60) : '(empty)'}`}
                    style={{
                      position: 'absolute',
                      left: `${r.bbox.x * 100}%`,
                      top: `${r.bbox.y * 100}%`,
                      width: `${r.bbox.w * 100}%`,
                      height: `${r.bbox.h * 100}%`,
                      border: `1.5px solid ${REGION_COLORS[r.kind]}`,
                      borderRadius: 2,
                      pointerEvents: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: '0.72rem' }}>
                {(['heading', 'text', 'math', 'diagram', 'uncertain'] as PageRegionKind[]).map((k) => (
                  <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: REGION_COLORS[k] }} />
                    {k}
                  </span>
                ))}
              </div>
            </div>

            {/* Right: Confidence + Correction Editor */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <Badge tone={activePage.status === 'verified' ? 'success' : activePage.confidenceBand === 'high' ? 'success' : activePage.confidenceBand === 'medium' ? 'warning' : 'danger'}>
                  {activePage.status === 'verified' ? 'Verified' : `Confidence: ${Math.round(activePage.confidence * 100)}% (${activePage.confidenceBand})`}
                </Badge>
                <Badge>{activePage.contentKind}</Badge>
                <Badge tone="info">{activePage.engine}</Badge>
                <Badge>{activePage.orientation}</Badge>
              </div>

              {activePage.quality && (
                <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-secondary)' }}>
                  Quality: <strong>{activePage.quality.qualityLabel}</strong> · Brightness {activePage.quality.meanBrightness} · Contrast {activePage.quality.contrastStdDev} · Sharpness {activePage.quality.sharpnessScore} · Skew {activePage.quality.skewAngleDeg}°
                </div>
              )}

              <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
                {activePage.confidenceReasons.map((r, i) => <li key={i}>{r}</li>)}
              </ul>

              <div>
                <div className="sx-eyebrow" style={{ marginBottom: 4 }}>Extracted / Corrected Page Text</div>
                <textarea
                  aria-label="OCR corrected page text"
                  rows={8}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  placeholder={
                    activePage.status === 'needs-model'
                      ? 'No local handwriting/OCR text was extracted for this page. Transcribe here or connect optional local Ollama vision below.'
                      : 'Review or correct extracted text here…'
                  }
                  className="sx-input sx-mono"
                  style={{ width: '100%', padding: 10, fontSize: '0.8rem', minHeight: 160, resize: 'vertical' }}
                />
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <Button size="sm" variant="primary" onClick={() => void handleSaveCorrection(false)}>
                    <Save size={14} /> Save Correction
                  </Button>
                  <Button size="sm" onClick={() => void handleSaveCorrection(true)}>
                    <CheckCircle2 size={14} /> Mark Verified
                  </Button>
                </div>
              </div>

              {activePage.mathExpressions.length > 0 && (
                <div>
                  <div className="sx-eyebrow" style={{ marginBottom: 4 }}>Detected Mathematical Expressions ({activePage.mathExpressions.length})</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 150, overflowY: 'auto' }}>
                    {activePage.mathExpressions.map((expr, i) => (
                      <code
                        key={i}
                        className="sx-mono"
                        style={{
                          fontSize: '0.75rem',
                          padding: '4px 8px',
                          background: 'var(--sx-bg-canvas)',
                          border: '1px solid var(--sx-border-hairline)',
                          borderRadius: 'var(--sx-radius-sm)'
                        }}
                      >
                        {expr}
                      </code>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Segmented Regions Table */}
          {activePage.regions.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--sx-border-hairline)' }}>
              <div className="sx-eyebrow" style={{ marginBottom: 8 }}>
                <Layers size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Segmented Regions ({activePage.regions.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
                {activePage.regions.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'auto 1fr auto',
                      gap: 8,
                      alignItems: 'center',
                      padding: 6,
                      borderRadius: 'var(--sx-radius-sm)',
                      border: '1px solid var(--sx-border-hairline)',
                      background: 'var(--sx-bg-canvas)'
                    }}
                  >
                    <Badge>{r.kind}</Badge>
                    <Input
                      aria-label={`Region ${r.id} text`}
                      value={r.text}
                      placeholder="(empty — enter text for this region)"
                      onChange={(e) => void updateRegionText(r.id, e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant={r.verifiedByUser ? 'primary' : 'ghost'}
                      aria-label={`Verify region ${r.id}`}
                      onClick={() => void updateRegionText(r.id, r.text, true)}
                    >
                      <CheckCircle2 size={14} />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Optional Local OCR / Vision Model Setup */}
      <Card padding={18}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Cpu size={16} strokeWidth={1.75} />
          <strong>Optional Local OCR &amp; Handwriting Models</strong>
        </div>
        <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
          Synadex never downloads huge models automatically and never calls paid cloud APIs. Connect a <strong>localhost Ollama</strong> vision model for scanned/handwritten notes, or import local model files (<code>.traineddata</code> / <code>.onnx</code>) into content-addressed storage.
        </p>

        {/* Localhost Ollama Vision */}
        <div style={{ padding: 12, borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)', marginBottom: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
            <Input
              aria-label="Local Ollama base URL"
              value={ollamaUrl}
              onChange={(e) => setOllamaUrl(e.target.value)}
              style={{ maxWidth: 260 }}
            />
            <Button size="sm" onClick={() => void testLocalOllama()}>
              <Eye size={14} /> Check Localhost Ollama
            </Button>
            {ollamaModels.length > 0 && (
              <Select aria-label="Select Ollama vision model" value={ollamaSelected} onChange={(e) => setOllamaSelected(e.target.value)}>
                {ollamaModels.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            )}
          </div>
          <Switch
            checked={useOllamaForScanned}
            onChange={setUseOllamaForScanned}
            label="Opt-in: use selected localhost Ollama vision model on scanned/handwritten pages"
          />
          {ollamaStatus && (
            <div className="sx-mono" style={{ fontSize: '0.73rem', color: 'var(--sx-text-secondary)', marginTop: 6 }}>
              {ollamaStatus}
            </div>
          )}
        </div>

        {/* Local Model File Import */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            ref={modelFileRef}
            type="file"
            accept=".traineddata,.onnx,.bin,.safetensors"
            aria-label="Import local OCR model file"
            style={{ display: 'none' }}
            onChange={(e) => {
              void handleImportModelFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Input
            aria-label="Model license metadata"
            placeholder="Model license (e.g. Apache-2.0)"
            value={modelLicense}
            onChange={(e) => setModelLicense(e.target.value)}
            style={{ maxWidth: 240 }}
          />
          <Button size="sm" onClick={() => modelFileRef.current?.click()}>
            <Upload size={14} /> Import Local Model File
          </Button>
        </div>

        {modelsCol.items.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
            {modelsCol.items.map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 10px',
                  borderRadius: 'var(--sx-radius-sm)',
                  border: '1px solid var(--sx-border-hairline)',
                  flexWrap: 'wrap'
                }}
              >
                <span style={{ fontSize: '0.8rem' }}>
                  <ScanText size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  <strong>{m.data.name}</strong> · <Badge>{m.data.kind}</Badge> · {formatBytes(m.data.sizeBytes)} · <span className="sx-mono">{m.data.license}</span>
                </span>
                <Button size="sm" variant="ghost" aria-label={`Remove model ${m.data.name}`} onClick={() => void removeModelPack(m.id, m.data)}>
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
