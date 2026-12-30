import { describe, expect, it, vi } from 'vitest';
import {
  adaptiveThreshold,
  applyUserPageCorrection,
  assessImageQuality,
  classifyPageContentKind,
  createModelRecord,
  detectMathExpressions,
  isLocalhostOllamaUrl,
  listOcrPagesForDocument,
  medianDenoise3x3,
  preprocessImageBuffer,
  recognizePageWithLocalOllama,
  reconstructPdfTextRegions,
  runDocumentOcrJob,
  scorePageConfidence,
  segmentBinaryPage,
  stretchGrayscaleContrast,
  toGrayscale,
  type DocumentPageOcrRecord
} from '@synadex/core/ocr';
import { DexieAdapter } from '@synadex/database';
import { generateId, nowMs, type DocumentRecord } from '@synadex/shared';

function makeSyntheticPageRgba(width: number, height: number, drawInk: (x: number, y: number) => boolean) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      const v = drawInk(x, y) ? 20 : 245;
      data[p] = v;
      data[p + 1] = v;
      data[p + 2] = v;
      data[p + 3] = 255;
    }
  }
  return { width, height, data };
}

describe('M2 — Preprocessing, Segmentation & Image Quality', () => {
  it('converts RGBA to grayscale, stretches contrast, denoises speckle, and thresholds ink accurately', () => {
    const img = makeSyntheticPageRgba(80, 60, (x, y) => y >= 15 && y <= 20 && x >= 10 && x <= 70);
    const gray = toGrayscale(img);
    expect(gray.length).toBe(80 * 60);
    expect(gray[17 * 80 + 30]).toBeLessThan(40);
    expect(gray[2 * 80 + 2]).toBeGreaterThan(230);

    const stretched = stretchGrayscaleContrast(gray);
    expect(stretched[17 * 80 + 30]).toBe(0);

    // Single white-background speckle noise pixel removed by 3x3 median
    const noisy = new Uint8Array(gray);
    noisy[5 * 80 + 5] = 0;
    const denoised = medianDenoise3x3(noisy, 80, 60);
    expect(denoised[5 * 80 + 5]).toBeGreaterThan(200);

    const bin = adaptiveThreshold(gray, 80, 60, 15, 10);
    expect(bin[17 * 80 + 30]).toBe(0);
    expect(bin[2 * 80 + 2]).toBe(255);

    const pre = preprocessImageBuffer(img, { stretchContrast: true, denoise: true, adaptiveThreshold: true });
    expect(pre.rgba.length).toBe(img.data.length);
  });

  it('assesses quality honestly and segments text vs tall diagram bands', () => {
    const blank = makeSyntheticPageRgba(80, 80, () => false);
    const blankQ = assessImageQuality(blank);
    expect(blankQ.notes.some((n) => /blank/i.test(n))).toBe(true);

    // Text line at top + tall sparse box diagram in middle
    const page = makeSyntheticPageRgba(120, 120, (x, y) => {
      const textBand = y >= 10 && y <= 14 && x >= 10 && x <= 100 && x % 2 === 0;
      const diagBox =
        y >= 40 &&
        y <= 85 &&
        x >= 25 &&
        x <= 95 &&
        (y === 40 || y === 85 || x === 25 || x === 95);
      return textBand || diagBox;
    });
    const q = assessImageQuality(page);
    expect(q.inkCoverageRatio).toBeGreaterThan(0.01);

    const pre = preprocessImageBuffer(page, { adaptiveThreshold: true });
    const bands = segmentBinaryPage(pre.binary, 120, 120);
    expect(bands.length).toBeGreaterThanOrEqual(2);
    expect(bands.some((b) => b.kind === 'diagram')).toBe(true);
    for (const b of bands) {
      expect(b.bbox.x).toBeGreaterThanOrEqual(0);
      expect(b.bbox.y).toBeGreaterThanOrEqual(0);
      expect(b.bbox.x + b.bbox.w).toBeLessThanOrEqual(1.001);
      expect(b.bbox.y + b.bbox.h).toBeLessThanOrEqual(1.001);
    }
  });
});

describe('M2 — Embedded PDF Extraction, Math Detection & Confidence Scoring', () => {
  it('reconstructs ordered lines, headings, math regions, and normalized bboxes from PDF text runs', () => {
    const { text, regions } = reconstructPdfTextRegions(
      [
        { str: 'Rotational Motion', x: 50, y: 720, width: 180, height: 22 },
        { str: 'F = ma', x: 50, y: 650, width: 60, height: 12 },
        { str: 'Newton second', x: 50, y: 680, width: 90, height: 12 },
        { str: 'law statement.', x: 145, y: 680, width: 95, height: 12 }
      ],
      600,
      800
    );

    expect(text).toBe('Rotational Motion\nNewton second law statement.\nF = ma');
    expect(regions[0]?.kind).toBe('heading');
    expect(regions[1]?.kind).toBe('text');
    expect(regions[2]?.kind).toBe('math');
    expect(regions[0]!.bbox.y).toBeLessThan(regions[2]!.bbox.y);
  });

  it('detects real mathematical lines without flagging plain prose', () => {
    const exprs = detectMathExpressions(
      [
        'Today we revise rotational dynamics concepts carefully.',
        'τ = I α',
        'Evaluate ∫ x^2 dx from 0 to 2',
        'Kinetic energy K = 1/2 m v^2'
      ].join('\n')
    );
    expect(exprs).toHaveLength(3);
    expect(exprs.some((e) => e.includes('τ'))).toBe(true);
    expect(exprs.some((e) => e.includes('∫'))).toBe(true);
  });

  it('scores confidence honestly and classifies page content kinds', () => {
    const clean = scorePageConfidence({ engine: 'pdf-embedded', text: 'Force equals mass times acceleration.', quality: null, mathCount: 0 });
    expect(clean.band).toBe('high');
    expect(clean.confidence).toBeGreaterThanOrEqual(0.9);

    const garbled = scorePageConfidence({ engine: 'pdf-embedded', text: 'a\uFFFD\uFFFD\uFFFD\uFFFD b', quality: null, mathCount: 1 });
    expect(garbled.confidence).toBeLessThan(0.6);
    expect(garbled.band).toBe('low');

    const empty = scorePageConfidence({ engine: 'none', text: '', quality: null, mathCount: 0 });
    expect(empty.confidence).toBe(0);
    expect(empty.band).toBe('none');

    expect(classifyPageContentKind(0, null)).toBe('blank');
    const inkPage = {
      meanBrightness: 220,
      contrastStdDev: 40,
      sharpnessScore: 55,
      inkCoverageRatio: 0.05,
      skewAngleDeg: 0,
      qualityLabel: 'good' as const,
      notes: []
    };
    expect(classifyPageContentKind(200, inkPage)).toBe('digital');
    expect(classifyPageContentKind(0, inkPage)).toBe('scanned');
    expect(classifyPageContentKind(0, { ...inkPage, contrastStdDev: 20 })).toBe('handwritten');
  });
});

describe('M2 — Localhost Ollama Guard, Persistent OCR Job & User Correction', () => {
  it('strictly restricts Ollama OCR requests to localhost / 127.0.0.1', async () => {
    expect(isLocalhostOllamaUrl('http://127.0.0.1:11434')).toBe(true);
    expect(isLocalhostOllamaUrl('http://localhost:11434')).toBe(true);
    expect(isLocalhostOllamaUrl('https://api.openai.com/v1')).toBe(false);

    await expect(
      recognizePageWithLocalOllama({
        baseUrl: 'https://example.com',
        model: 'llava',
        imageBase64Png: 'AAAA'
      })
    ).rejects.toThrow(/localhost/i);

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ response: 'Q1. Find F when m=2 kg, a=5 m/s^2' })
    });
    const res = await recognizePageWithLocalOllama({
      baseUrl: 'http://127.0.0.1:11434',
      model: 'llava:7b',
      imageBase64Png: 'AAAA',
      fetchImpl: mockFetch as unknown as typeof fetch
    });
    expect(res.text).toContain('Q1.');
    expect(res.modelVersion).toBe('ollama:llava:7b');
  });

  it('persists page OCR records via processing_jobs and preserves rawText after user correction', async () => {
    const db = await DexieAdapter.open(`m2_ocr_${generateId()}`);
    const ts = nowMs();
    const doc: DocumentRecord = await db.upsertDocument({
      id: generateId(),
      workspace_id: 'default',
      sha256: 'a'.repeat(64),
      filename: 'Physics_L05.pdf',
      mime_type: 'application/pdf',
      doc_kind: 'pdf',
      size_bytes: 12000,
      page_count: 2,
      current_page: 1,
      blob_backend: 'memory',
      storage_key: 'a'.repeat(64),
      source_institution: null,
      subject: 'Physics',
      chapter: 'Rotation',
      lecture_label: 'Lecture 05',
      status: 'ready',
      error_message: null,
      last_opened_at: null,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      device_id: db.deviceId
    });

    const run = await runDocumentOcrJob({
      adapter: db,
      document: doc,
      workspaceId: 'default',
      totalPages: 2,
      extractPage: async (pageNumber): Promise<DocumentPageOcrRecord> => ({
        documentId: doc.id,
        pageNumber,
        width: 600,
        height: 800,
        orientation: 'portrait',
        contentKind: pageNumber === 1 ? 'digital' : 'handwritten',
        engine: pageNumber === 1 ? 'pdf-embedded' : 'none',
        rawText: pageNumber === 1 ? 'Torque = r x F' : '',
        correctedText: null,
        mathExpressions: pageNumber === 1 ? ['Torque = r x F'] : [],
        regions: [],
        quality: null,
        confidence: pageNumber === 1 ? 0.94 : 0,
        confidenceBand: pageNumber === 1 ? 'high' : 'none',
        confidenceReasons: [],
        status: pageNumber === 1 ? 'extracted' : 'needs-model',
        modelVersion: pageNumber === 1 ? 'pdfjs-text-layer' : null,
        updatedAt: new Date().toISOString()
      })
    });

    expect(run.status).toBe('done');
    const saved = await listOcrPagesForDocument(db, doc.id, 'default');
    expect(saved).toHaveLength(2);
    expect(saved[1]?.status).toBe('needs-model');

    const corrected = await applyUserPageCorrection(db, saved[1]!, 'default', {
      correctedText: 'Angular momentum L = I ω',
      markVerified: true
    });
    expect(corrected.status).toBe('verified');
    expect(corrected.confidence).toBe(1);
    expect(corrected.rawText).toBe('');
    expect(corrected.mathExpressions).toEqual(['Angular momentum L = I ω']);

    const jobs = await db.listProcessingJobs('done');
    expect(jobs.some((j) => j.job_type === 'ocr' && j.progress_pct === 100)).toBe(true);

    const modelRec = createModelRecord({
      name: 'eng.traineddata',
      kind: 'ocr-text',
      source: 'local-file',
      storageKey: 'b'.repeat(64),
      sizeBytes: 4_000_000,
      license: 'Apache-2.0'
    });
    expect(modelRec.enabled).toBe(true);
    expect(modelRec.storageKey).toBe('b'.repeat(64));

    await db.close();
  });
});
