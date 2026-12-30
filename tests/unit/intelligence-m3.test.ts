import { describe, expect, it } from 'vitest';
import {
  extractDocumentIntelligence,
  inferQuestionType,
  loadDocumentIntelligence,
  parseAnswerKeyEntries,
  runAndPersistDocumentIntelligence,
  splitInlineOptions,
  stripAnswerLeakage,
  EXTRACTED_QUESTIONS_COLLECTION,
  type ExtractedQuestionRecord
} from '@synadex/core/intelligence';
import type { DocumentPageOcrRecord } from '@synadex/core/ocr';
import { DexieAdapter } from '@synadex/database';
import { generateId, nowMs, type DocumentRecord } from '@synadex/shared';

function makePage(documentId: string, pageNumber: number, text: string, confidence = 0.96): DocumentPageOcrRecord {
  return {
    documentId,
    pageNumber,
    width: 600,
    height: 800,
    orientation: 'portrait',
    contentKind: 'digital',
    engine: 'pdf-embedded',
    rawText: text,
    correctedText: null,
    mathExpressions: [],
    regions: [],
    quality: null,
    confidence,
    confidenceBand: confidence >= 0.85 ? 'high' : 'low',
    confidenceReasons: [],
    status: 'extracted',
    modelVersion: 'pdfjs-text-layer',
    updatedAt: new Date().toISOString()
  };
}

function makeDoc(id: string, filename: string, lectureLabel: string | null = null): DocumentRecord {
  const ts = nowMs();
  return {
    id,
    workspace_id: 'default',
    sha256: id.padEnd(64, '0').slice(0, 64),
    filename,
    mime_type: 'application/pdf',
    doc_kind: 'pdf',
    size_bytes: 50000,
    page_count: 3,
    current_page: 1,
    blob_backend: 'memory',
    storage_key: id.padEnd(64, '0').slice(0, 64),
    source_institution: null,
    subject: null,
    chapter: null,
    lecture_label: lectureLabel,
    status: 'ready',
    error_message: null,
    last_opened_at: null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    device_id: 'dev-test'
  };
}

describe('M3 — Document Intelligence Parsing Primitives', () => {
  it('splits both inline packed and standalone MCQ options cleanly', () => {
    expect(splitInlineOptions('A) 10 N  B) 20 N  C) 30 N  D) 40 N')).toEqual([
      { key: 'A', text: '10 N' },
      { key: 'B', text: '20 N' },
      { key: 'C', text: '30 N' },
      { key: 'D', text: '40 N' }
    ]);
    expect(splitInlineOptions('(B) Work done by friction')).toEqual([
      { key: 'B', text: 'Work done by friction' }
    ]);
    expect(splitInlineOptions('Plain sentence without option prefix')).toEqual([]);
  });

  it('scrubs accidentally attached answer/solution tails from stems and options', () => {
    const out = stripAnswerLeakage('Calculate force F = ma. Ans: B', [
      { key: 'A', text: '10 N' },
      { key: 'B', text: '20 N Solution: F = 2 * 10' }
    ]);
    expect(out.stem).toBe('Calculate force F = ma.');
    expect(out.options[1]?.text).toBe('20 N');
    expect(out.leakedAnswer).toBe('B');
    expect(out.leakedExplanation).toBe('F = 2 * 10');
  });

  it('parses Answer Key entries and infers diverse question types honestly', () => {
    const keys = parseAnswerKeyEntries('1. (B)   2. C   3: A, C   4 - 42');
    expect(keys.get('1')).toBe('B');
    expect(keys.get('2')).toBe('C');
    expect(keys.get('3')).toBe('A,C');
    expect(keys.get('4')).toBe('42');

    expect(inferQuestionType('Assertion: X. Reason: Y.', [{ key: 'A', text: 'Both true' }, { key: 'B', text: 'False' }], 'A').type).toBe('assertion-reason');
    expect(inferQuestionType('Match Column I with Column II.', [], 'A-1,B-2').type).toBe('match-matrix');
    expect(inferQuestionType('Force is a ____ quantity.', [], 'vector').type).toBe('fill-blank');
    expect(inferQuestionType('Select one or more correct options:', [{ key: 'A', text: '1' }, { key: 'B', text: '2' }], 'A,B').type).toBe('multi-msq');
    expect(inferQuestionType('Find the nearest integer value of x.', [], '7').type).toBe('integer');
    expect(inferQuestionType('State and prove Gauss law.', [], null).type).toBe('long-subjective');
    expect(inferQuestionType('Random fragment', [], null)).toMatchObject({ type: 'unknown', confident: false });
  });
});

describe('M3 — Multi-page Lecture Fixture Extraction & Answer Separation', () => {
  const page1 = [
    'Subject: Physics',
    'Chapter: Rotational Motion',
    'Lecture 05',
    'Definition: Torque is the rotational analogue of force about an axis.',
    'Theorem: Parallel Axis Theorem states I = I_cm + M d^2.',
    'τ = I α',
    'Q1. Calculate the force acting on a 2 kg body accelerating at 10 m/s^2.',
    'A) 10 N  B) 20 N  C) 30 N  D) 40 N',
    'Solution: F = ma = 2 * 10 = 20 N.',
    'Answer: B',
    'Q2. A solid cylinder rolls without slipping down a rough incline of angle θ.'
  ].join('\n');

  const page2 = [
    'Page 2 / 3',
    'Find its linear acceleration along the plane.',
    'A) g sinθ',
    'B) (2/3) g sinθ',
    'C) (1/2) g sinθ',
    'D) (3/4) g sinθ',
    'Q3. Which of the following are conserved (one or more correct)?',
    'A) Angular momentum  B) Kinetic energy  C) Linear momentum  D) Torque',
    'Q4. Find the nearest integer value of the radius in cm.',
    'Q5. In the circuit shown in figure, identify the current direction.',
    'Common Mistake: Never apply rolling condition when slipping occurs.',
    'Homework: Solve DPP 05 questions 1 to 10.'
  ].join('\n');

  const page3 = [
    'Answer Key',
    '2. (B)   3. A, C   5. D'
  ].join('\n');

  it('extracts questions, stitches multi-page Q2, separates answers/explanations, matches later answer key, and flags missing Q4', () => {
    const doc = makeDoc('doc-rot-05', 'Rotational_Motion_Lecture_05.pdf');
    const out = extractDocumentIntelligence(doc, [
      makePage(doc.id, 1, page1),
      makePage(doc.id, 2, page2),
      makePage(doc.id, 3, page3)
    ]);

    // Metadata
    expect(out.summary.metadata.subject).toBe('Physics');
    expect(out.summary.metadata.chapter).toBe('Rotational Motion');
    expect(out.summary.metadata.lectureLabel).toBe('Lecture 05');
    expect(out.summary.questionsCount).toBe(5);
    expect(out.summary.multiPageQuestionsCount).toBe(1);
    expect(out.summary.answerKeyMatchedCount).toBe(3); // Q2, Q3, Q5 matched from page 3 Answer Key
    expect(out.summary.answersMissingCount).toBe(1); // Q4 genuinely unavailable!

    // Q1 teacher answer + explanation separated with ZERO leakage
    const q1 = out.questions.find((q) => q.questionNumber === 'Q1')!;
    expect(q1.stem).not.toMatch(/Solution|Answer|20 N/i);
    expect(q1.options).toHaveLength(4);
    expect(q1.answer).toBe('B');
    expect(q1.explanation).toContain('F = ma');
    expect(q1.answerStatus).toBe('teacher-provided');

    // Q2 stitched cleanly across P1-P2, footer noise ignored, answer matched from P3
    const q2 = out.questions.find((q) => q.questionNumber === 'Q2')!;
    expect(q2.isMultiPage).toBe(true);
    expect(q2.sourcePages).toEqual([1, 2, 3].filter((p) => p <= 2));
    expect(q2.stem).toContain('solid cylinder');
    expect(q2.stem).toContain('linear acceleration');
    expect(q2.stem).not.toContain('Page 2 / 3');
    expect(q2.options).toHaveLength(4);
    expect(q2.answer).toBe('B');
    expect(q2.answerStatus).toBe('answer-key');
    expect(q2.answerSourcePages).toEqual([3]);

    // Q3 MSQ inferred
    const q3 = out.questions.find((q) => q.questionNumber === 'Q3')!;
    expect(q3.questionType).toBe('multi-msq');
    expect(q3.answer).toBe('A,C');

    // Q4 missing answer honestly flagged in Review Inbox
    const q4 = out.questions.find((q) => q.questionNumber === 'Q4')!;
    expect(q4.answer).toBeNull();
    expect(q4.answerStatus).toBe('unavailable');
    expect(q4.needsReview).toBe(true);
    expect(out.reviewItems.some((r) => r.itemId === q4.id && /unavailable/i.test(r.reason))).toBe(true);

    // Theory & formulas extracted with source page lineage
    expect(out.theory.some((t) => t.kind === 'definition' && t.sourcePages.includes(1))).toBe(true);
    expect(out.theory.some((t) => t.kind === 'theorem' && t.sourcePages.includes(1))).toBe(true);
    expect(out.theory.some((t) => t.kind === 'formula' && t.content.includes('τ = I α'))).toBe(true);
    expect(out.theory.some((t) => t.kind === 'common-mistake' && t.sourcePages.includes(2))).toBe(true);
    expect(out.theory.some((t) => t.kind === 'homework' && t.sourcePages.includes(2))).toBe(true);
  });

  it('keeps Lecture 01 Q1 and Lecture 02 Q1 strictly isolated and preserves verified entries on re-run', async () => {
    const db = await DexieAdapter.open(`m3_iso_${generateId()}`);
    const doc1 = await db.upsertDocument(makeDoc('doc-l1', 'Physics_Lecture_01.pdf', 'Lecture 01'));
    const doc2 = await db.upsertDocument(makeDoc('doc-l2', 'Physics_Lecture_02.pdf', 'Lecture 02'));

    const res1 = await runAndPersistDocumentIntelligence(db, doc1, [
      makePage(doc1.id, 1, 'Q1. Define speed.\nAns: Distance per unit time.')
    ]);
    const res2 = await runAndPersistDocumentIntelligence(db, doc2, [
      makePage(doc2.id, 1, 'Q1. Define velocity.\nAns: Displacement per unit time.')
    ]);

    expect(res1.questions[0]!.id).not.toBe(res2.questions[0]!.id);

    // Mark doc1 Q1 verified with custom correction
    const verifiedQ1: ExtractedQuestionRecord = {
      ...res1.questions[0]!,
      stem: 'Define speed (student verified).',
      verifiedByUser: true,
      userCorrected: true
    };
    await db.upsertEntity(EXTRACTED_QUESTIONS_COLLECTION, verifiedQ1.id, JSON.stringify(verifiedQ1), 'default');

    // Re-run extraction on doc1 — verified Q1 must NOT be overwritten, doc2 must remain untouched
    await runAndPersistDocumentIntelligence(db, doc1, [
      makePage(doc1.id, 1, 'Q1. Raw re-extracted text.\nAns: Distance/time.')
    ]);
    const loaded1 = await loadDocumentIntelligence(db, doc1.id, 'default');
    const loaded2 = await loadDocumentIntelligence(db, doc2.id, 'default');

    expect(loaded1?.questions[0]?.stem).toBe('Define speed (student verified).');
    expect(loaded1?.questions[0]?.verifiedByUser).toBe(true);
    expect(loaded2?.questions[0]?.stem).toBe('Define velocity.');

    const jobs = await db.listProcessingJobs('done');
    expect(jobs.some((j) => j.job_type === 'extract')).toBe(true);

    await db.close();
  });
});
