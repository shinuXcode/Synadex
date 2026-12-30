import { generateId, nowMs, type DocumentRecord } from '@synadex/shared';
import type { DatabaseAdapter } from '@synadex/database';
import type { ImageQualityMetrics, NormalizedBBox, SegmentedBand } from './ocr-preprocess';

export * from './ocr-preprocess';

/* ============================================================================
 * M2 — Offline OCR, Page Segmentation, Confidence & Correction Engine
 * Subpath export: @synadex/core/ocr (0 bytes in core shell bundle).
 *
 * Strict honesty rules:
 * - Always extract embedded PDF text first instead of running unnecessary OCR.
 * - Never invent unreadable handwriting text; when no local OCR/vision model
 *   is installed, keep raw image regions and flag page as 'needs-model'.
 * - Remote cloud APIs are NEVER called; optional Ollama vision is localhost-only.
 * ============================================================================ */

export const DOCUMENT_PAGES_COLLECTION = 'document_pages';
export const OCR_MODELS_COLLECTION = 'ocr_models';

export type PageContentKind = 'digital' | 'scanned' | 'handwritten' | 'mixed' | 'blank';
export type OcrEngineId = 'pdf-embedded' | 'local-ocr' | 'ollama-vision' | 'manual' | 'none';
export type PageExtractionStatus = 'extracted' | 'low-confidence' | 'needs-model' | 'verified' | 'failed';
export type PageRegionKind = 'heading' | 'text' | 'math' | 'diagram' | 'table' | 'uncertain';

export interface PageTextRun {
  str: string;
  x: number;      // raw PDF viewport units
  y: number;
  width: number;
  height: number;
}

export interface DocumentPageRegion {
  id: string;
  bbox: NormalizedBBox;
  kind: PageRegionKind;
  text: string;
  confidence: number; // 0..1
  verifiedByUser: boolean;
  userCorrected: boolean;
}

export interface DocumentPageOcrRecord {
  documentId: string;
  pageNumber: number;
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
  contentKind: PageContentKind;
  engine: OcrEngineId;
  rawText: string;
  correctedText: string | null;
  mathExpressions: string[];
  regions: DocumentPageRegion[];
  quality: ImageQualityMetrics | null;
  confidence: number; // 0..1
  confidenceBand: 'high' | 'medium' | 'low' | 'none';
  confidenceReasons: string[];
  status: PageExtractionStatus;
  modelVersion: string | null;
  updatedAt: string;
}

export interface InstalledOcrModelRecord {
  id: string;
  name: string;
  kind: 'ocr-text' | 'handwriting' | 'math-latex' | 'ollama-vision';
  source: 'local-file' | 'ollama-local';
  storageKey: string | null; // content-addressed blob hash if imported file
  sizeBytes: number;
  license: string;
  notes: string;
  enabled: boolean;
  installedAt: string;
}

const MATH_SYMBOL_RE = /[∫∬∭∮∑∏√∛∞≈≠≤≥±×÷·∂∇∆δΔπθαβγλμωΩσΣρτφΦψΨ∈∉⊂⊃∪∩→⇒⇔°]/;
const MATH_EXPR_LINE_RE =
  /(?:[∫∑∏√∂∇]|\\(?:frac|int|sum|sqrt|lim|sin|cos|tan|log|ln|alpha|beta|theta|Delta|pi|vec|matrix)|(?:[a-zA-Z]\s*=\s*[-+0-9a-zA-Z(√∫])|(?:\b(?:sin|cos|tan|cot|sec|cosec|log|ln|lim)\s*[(\s])|(?:\^[{0-9a-zA-Z+-]+|\d+\s*\/\s*\d+))/;

/** Detects genuine mathematical/scientific expressions inside extracted lines without inventing formulas. */
export function detectMathExpressions(text: string): string[] {
  const found = new Set<string>();
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.length > 180) continue;
    if (MATH_SYMBOL_RE.test(line) || MATH_EXPR_LINE_RE.test(line)) {
      found.add(line);
    }
  }
  return Array.from(found).slice(0, 60);
}

/** Reconstructs readable lines & bounding-box regions from pdfjs text runs. */
export function reconstructPdfTextRegions(
  runs: PageTextRun[],
  pageWidth: number,
  pageHeight: number
): { text: string; regions: DocumentPageRegion[] } {
  const cleaned = runs
    .map((r) => ({ ...r, str: r.str.replace(/\s+/g, ' ').trim() }))
    .filter((r) => r.str.length > 0);

  if (cleaned.length === 0) return { text: '', regions: [] };

  // Sort top-to-bottom (PDF y decreases downward), then left-to-right
  const sorted = [...cleaned].sort((a, b) => {
    const tol = Math.max(4, Math.min(a.height, b.height) * 0.6);
    if (Math.abs(a.y - b.y) > tol) return b.y - a.y;
    return a.x - b.x;
  });

  // Group runs into horizontal lines
  const lines: Array<{ runs: PageTextRun[]; y: number; maxH: number }> = [];
  for (const run of sorted) {
    const prev = lines[lines.length - 1];
    if (prev && Math.abs(prev.y - run.y) <= Math.max(4, prev.maxH * 0.65)) {
      prev.runs.push(run);
      prev.maxH = Math.max(prev.maxH, run.height);
    } else {
      lines.push({ runs: [run], y: run.y, maxH: Math.max(8, run.height) });
    }
  }

  const heights = lines.map((l) => l.maxH).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] ?? 12;
  const safeW = Math.max(1, pageWidth);
  const safeH = Math.max(1, pageHeight);

  const lineTexts: string[] = [];
  const regions: DocumentPageRegion[] = [];

  lines.forEach((line, idx) => {
    line.runs.sort((a, b) => a.x - b.x);
    const text = line.runs.map((r) => r.str).join(' ').replace(/\s+/g, ' ').trim();
    if (!text) return;
    lineTexts.push(text);

    const minX = Math.min(...line.runs.map((r) => r.x));
    const maxX = Math.max(...line.runs.map((r) => r.x + Math.max(4, r.width)));
    const topY = Math.max(0, safeH - (line.y + line.maxH));
    const bbox: NormalizedBBox = {
      x: Number(Math.max(0, Math.min(1, minX / safeW)).toFixed(4)),
      y: Number(Math.max(0, Math.min(1, topY / safeH)).toFixed(4)),
      w: Number(Math.max(0.01, Math.min(1, (maxX - minX) / safeW)).toFixed(4)),
      h: Number(Math.max(0.01, Math.min(1, line.maxH / safeH)).toFixed(4))
    };

    const isMath = MATH_SYMBOL_RE.test(text) || MATH_EXPR_LINE_RE.test(text);
    const isHeading = !isMath && line.maxH >= medianH * 1.28 && text.length <= 120;
    const kind: PageRegionKind = isMath ? 'math' : isHeading ? 'heading' : 'text';

    regions.push({
      id: `r-${idx + 1}`,
      bbox,
      kind,
      text,
      confidence: isMath ? 0.88 : 0.96,
      verifiedByUser: false,
      userCorrected: false
    });
  });

  return { text: lineTexts.join('\n'), regions };
}

/** Converts visual projection-segmented bands into editable DocumentPageRegions. */
export function bandsToPageRegions(bands: SegmentedBand[]): DocumentPageRegion[] {
  return bands.map((b, idx) => ({
    id: `seg-${idx + 1}`,
    bbox: b.bbox,
    kind: b.kind,
    text: '',
    confidence: 0,
    verifiedByUser: false,
    userCorrected: false
  }));
}

/** Honest confidence scoring with explicit human-readable reasons. */
export function scorePageConfidence(input: {
  engine: OcrEngineId;
  text: string;
  quality: ImageQualityMetrics | null;
  mathCount: number;
}): { confidence: number; band: DocumentPageOcrRecord['confidenceBand']; reasons: string[] } {
  const reasons: string[] = [];
  if (input.engine === 'manual') {
    return { confidence: 1, band: 'high', reasons: ['Manually verified or transcribed by student.'] };
  }
  if (input.engine === 'none' || !input.text.trim()) {
    reasons.push('No readable text extracted on this page.');
    if (input.quality?.qualityLabel === 'poor') {
      reasons.push('Low image quality detected (contrast/blur).');
    }
    reasons.push('Install/connect a local OCR or Ollama vision model, or transcribe manually in Review.');
    return { confidence: 0, band: 'none', reasons };
  }

  let score =
    input.engine === 'pdf-embedded'
      ? 0.96
      : input.engine === 'local-ocr'
        ? 0.78
        : 0.72; // ollama-vision local model estimate before user check

  if (input.engine === 'pdf-embedded') reasons.push('Extracted directly from embedded PDF text layer.');
  else if (input.engine === 'ollama-vision') reasons.push('Recognized by local Ollama vision model — verify equations.');
  else reasons.push('Recognized by local OCR engine.');

  const len = input.text.length;
  const replacementCount = (input.text.match(/\uFFFD/g) ?? []).length;
  if (replacementCount > 0) {
    const penalty = Math.min(0.45, (replacementCount / len) * 2.5);
    score -= penalty;
    reasons.push(`Contains ${replacementCount} undecoded symbol(s) ().`);
  }

  if (input.mathCount > 0) {
    score -= Math.min(0.12, input.mathCount * 0.02);
    reasons.push(`Contains ${input.mathCount} mathematical line(s) — verify fractions/symbols.`);
  }

  if (input.quality) {
    if (input.quality.qualityLabel === 'poor') {
      score -= 0.18;
      reasons.push('Low image quality (contrast or sharpness).');
    } else if (input.quality.qualityLabel === 'fair') {
      score -= 0.07;
      reasons.push('Moderate image quality.');
    }
  }

  const clamped = Number(Math.max(0.05, Math.min(0.99, score)).toFixed(2));
  const band: DocumentPageOcrRecord['confidenceBand'] =
    clamped >= 0.85 ? 'high' : clamped >= 0.6 ? 'medium' : 'low';
  return { confidence: clamped, band, reasons };
}

/** Classifies page content kind honestly from embedded text + ink/image metrics. */
export function classifyPageContentKind(
  embeddedTextLength: number,
  quality: ImageQualityMetrics | null
): PageContentKind {
  const ink = quality?.inkCoverageRatio ?? 0;
  if (embeddedTextLength < 10 && ink < 0.005) return 'blank';
  if (embeddedTextLength >= 60 && ink <= 0.18) return 'digital';
  if (embeddedTextLength >= 25 && ink > 0.18) return 'mixed';
  if (embeddedTextLength < 25 && ink >= 0.005) {
    // Visual ink present with little/no text layer => scanned or handwritten
    return quality && quality.contrastStdDev >= 28 ? 'scanned' : 'handwritten';
  }
  return 'mixed';
}

export function ocrPageEntityId(documentId: string, pageNumber: number): string {
  return `${documentId}:p${String(pageNumber).padStart(4, '0')}`;
}

export async function listOcrPagesForDocument(
  adapter: DatabaseAdapter,
  documentId: string,
  workspaceId: string
): Promise<DocumentPageOcrRecord[]> {
  const rows = await adapter.listEntities(DOCUMENT_PAGES_COLLECTION, workspaceId);
  const out: DocumentPageOcrRecord[] = [];
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.data_json) as DocumentPageOcrRecord;
      if (parsed.documentId === documentId) out.push(parsed);
    } catch {
      // Skip malformed entry safely.
    }
  }
  return out.sort((a, b) => a.pageNumber - b.pageNumber);
}

export async function saveOcrPageRecord(
  adapter: DatabaseAdapter,
  record: DocumentPageOcrRecord,
  workspaceId: string
): Promise<void> {
  await adapter.upsertEntity(
    DOCUMENT_PAGES_COLLECTION,
    ocrPageEntityId(record.documentId, record.pageNumber),
    JSON.stringify(record),
    workspaceId
  );
}

export async function applyUserPageCorrection(
  adapter: DatabaseAdapter,
  page: DocumentPageOcrRecord,
  workspaceId: string,
  patch: { correctedText?: string; regions?: DocumentPageRegion[]; markVerified?: boolean }
): Promise<DocumentPageOcrRecord> {
  const nextText = patch.correctedText ?? page.correctedText ?? page.rawText;
  const nextRegions = patch.regions ?? page.regions;
  const verified = Boolean(patch.markVerified);
  const mathExpressions = detectMathExpressions(nextText);
  const scored = verified
    ? { confidence: 1, band: 'high' as const, reasons: ['Verified by student.'] }
    : scorePageConfidence({
        engine: nextText !== page.rawText ? 'manual' : page.engine,
        text: nextText,
        quality: page.quality,
        mathCount: mathExpressions.length
      });

  const updated: DocumentPageOcrRecord = {
    ...page,
    correctedText: nextText,
    regions: nextRegions,
    mathExpressions,
    confidence: scored.confidence,
    confidenceBand: scored.band,
    confidenceReasons: scored.reasons,
    status: verified ? 'verified' : nextText.trim() ? 'extracted' : page.status,
    updatedAt: new Date().toISOString()
  };

  await saveOcrPageRecord(adapter, updated, workspaceId);
  return updated;
}

/** Validates localhost-only endpoint for optional local Ollama vision OCR (zero cloud calls). */
export function isLocalhostOllamaUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    return (
      (u.protocol === 'http:' || u.protocol === 'https:') &&
      (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]')
    );
  } catch {
    return false;
  }
}

export async function recognizePageWithLocalOllama(input: {
  baseUrl: string;
  model: string;
  imageBase64Png: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}): Promise<{ text: string; modelVersion: string }> {
  if (!isLocalhostOllamaUrl(input.baseUrl)) {
    throw new Error('Ollama OCR endpoint must be localhost / 127.0.0.1 only (no external cloud calls).');
  }
  const fetchFn = input.fetchImpl ?? fetch;
  const endpoint = `${input.baseUrl.replace(/\/+$/, '')}/api/generate`;
  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: input.signal,
    body: JSON.stringify({
      model: input.model,
      stream: false,
      prompt:
        'Transcribe ALL visible printed text, handwritten notes, question numbers, options, and mathematical equations (use LaTeX for fractions/integrals/powers) faithfully. If a word is unreadable write [unreadable]. Do NOT solve or invent missing text.',
      images: [input.imageBase64Png]
    })
  });
  if (!res.ok) {
    throw new Error(`Local Ollama returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { response?: string };
  return {
    text: (data.response ?? '').trim(),
    modelVersion: `ollama:${input.model}`
  };
}

export interface RunOcrJobInput {
  adapter: DatabaseAdapter;
  document: DocumentRecord;
  workspaceId: string;
  totalPages: number;
  extractPage: (pageNumber: number) => Promise<DocumentPageOcrRecord>;
  onPageDone?: (page: DocumentPageOcrRecord, doneCount: number, total: number) => void;
  signal?: AbortSignal;
}

/**
 * Runs page-by-page extraction/OCR with persisted processing_jobs checkpoints
 * so reloading mid-document leaves completed pages intact and safe to resume.
 */
export async function runDocumentOcrJob(input: RunOcrJobInput): Promise<{
  pages: DocumentPageOcrRecord[];
  status: 'done' | 'cancelled' | 'failed';
  error?: string;
}> {
  const { adapter, document, workspaceId, totalPages, extractPage, onPageDone, signal } = input;
  const ts = nowMs();
  let job = await adapter.upsertProcessingJob({
    id: generateId(),
    workspace_id: workspaceId,
    document_id: document.id,
    job_type: 'ocr',
    label: `OCR ${document.filename}`,
    status: 'running',
    progress_pct: 0,
    processed_units: 0,
    total_units: totalPages,
    checkpoint_json: JSON.stringify({ stage: 'starting', lastPage: 0 }),
    error_message: null,
    attempts: 1,
    max_retries: 2,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    device_id: adapter.deviceId
  });

  const pages: DocumentPageOcrRecord[] = [];
  try {
    for (let p = 1; p <= totalPages; p++) {
      if (signal?.aborted) {
        await adapter.upsertProcessingJob({
          ...job,
          status: 'cancelled',
          error_message: 'Cancelled by user.',
          checkpoint_json: JSON.stringify({ stage: 'cancelled', lastPage: p - 1 }),
          updated_at: nowMs()
        });
        return { pages, status: 'cancelled' };
      }

      const pageRec = await extractPage(p);
      await saveOcrPageRecord(adapter, pageRec, workspaceId);
      pages.push(pageRec);

      const pct = Math.round((p / Math.max(1, totalPages)) * 100);
      job = await adapter.upsertProcessingJob({
        ...job,
        processed_units: p,
        progress_pct: pct,
        checkpoint_json: JSON.stringify({ stage: 'extracting', lastPage: p, engine: pageRec.engine }),
        updated_at: nowMs()
      });
      onPageDone?.(pageRec, p, totalPages);
    }

    await adapter.upsertProcessingJob({
      ...job,
      status: 'done',
      progress_pct: 100,
      processed_units: totalPages,
      checkpoint_json: JSON.stringify({ stage: 'complete', lastPage: totalPages }),
      updated_at: nowMs()
    });
    return { pages, status: 'done' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await adapter.upsertProcessingJob({
      ...job,
      status: 'failed',
      error_message: message,
      updated_at: nowMs()
    });
    return { pages, status: 'failed', error: message };
  }
}

export function createModelRecord(input: {
  name: string;
  kind: InstalledOcrModelRecord['kind'];
  source: InstalledOcrModelRecord['source'];
  storageKey: string | null;
  sizeBytes: number;
  license: string;
  notes?: string;
}): InstalledOcrModelRecord {
  return {
    id: `ocr-model-${generateId()}`,
    name: input.name.trim(),
    kind: input.kind,
    source: input.source,
    storageKey: input.storageKey,
    sizeBytes: input.sizeBytes,
    license: input.license.trim() || 'User-provided (verify license)',
    notes: input.notes?.trim() ?? '',
    enabled: true,
    installedAt: new Date().toISOString()
  };
}
