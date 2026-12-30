import { describe, expect, it } from 'vitest';
import {
  buildQuestionHierarchy,
  convertExtractedToBankQuestion,
  EQUATION_INPUT_SYMBOLS,
  isMissingAnswer,
  mapExtractedTypeToPracticeType,
  MISSING_ANSWER_SENTINEL,
  normalizeStemFingerprint,
  QUESTIONS_COLLECTION,
  syncExtractedQuestionsToBank
} from '@synadex/core/question-bank';
import {
  EXTRACTED_QUESTIONS_COLLECTION,
  type ExtractedQuestionRecord
} from '@synadex/core/intelligence';
import { DexieAdapter } from '@synadex/database';
import { generateId } from '@synadex/shared';

function makeExtracted(overrides: Partial<ExtractedQuestionRecord>): ExtractedQuestionRecord {
  return {
    id: overrides.id ?? `doc-1:lec-01:q1`,
    documentId: overrides.documentId ?? 'doc-1',
    workspaceId: 'default',
    filename: overrides.filename ?? 'Physics_L01.pdf',
    subject: overrides.subject ?? 'Physics',
    chapter: overrides.chapter ?? 'Rotational Motion',
    topic: overrides.topic ?? null,
    lectureLabel: overrides.lectureLabel ?? 'Lecture 01',
    sourceInstitution: null,
    questionNumber: overrides.questionNumber ?? 'Q1',
    questionOrder: overrides.questionOrder ?? 1,
    questionType: overrides.questionType ?? 'single-mcq',
    stem: overrides.stem ?? 'Calculate torque about the pivot.',
    options: overrides.options ?? [
      { key: 'A', text: '10 N·m' },
      { key: 'B', text: '20 N·m' }
    ],
    answer: overrides.answer === undefined ? 'B' : overrides.answer,
    explanation: overrides.explanation ?? 'τ = r F sinθ',
    answerStatus: overrides.answerStatus ?? (overrides.answer === null ? 'unavailable' : 'teacher-provided'),
    answerSourcePages: [1],
    sourcePages: overrides.sourcePages ?? [1],
    isMultiPage: overrides.isMultiPage ?? false,
    bboxes: [],
    confidence: 0.92,
    needsReview: false,
    reviewReasons: [],
    extractionMethod: 'deterministic-layout-v1',
    verifiedByUser: false,
    userCorrected: false,
    updatedAt: new Date().toISOString()
  };
}

describe('M4 — Intelligent Question Bank & Hierarchy', () => {
  it('normalizes stem fingerprints and maps all extracted question types', () => {
    expect(normalizeStemFingerprint('Calculate $F = ma$!')).toBe(normalizeStemFingerprint('calculate f = ma'));
    expect(mapExtractedTypeToPracticeType('decimal')).toBe('numerical');
    expect(mapExtractedTypeToPracticeType('paragraph')).toBe('comprehension');
    expect(mapExtractedTypeToPracticeType('multi-msq')).toBe('multi-msq');
    expect(mapExtractedTypeToPracticeType('integer')).toBe('integer');
    expect(mapExtractedTypeToPracticeType('unknown')).toBe('short-subjective');
    expect(EQUATION_INPUT_SYMBOLS.some((s) => s.insert.includes('\\frac'))).toBe(true);
    expect(EQUATION_INPUT_SYMBOLS.some((s) => s.insert.includes('\\int'))).toBe(true);
  });

  it('converts extracted questions while keeping missing answers honest (zero fabrication)', () => {
    const missing = convertExtractedToBankQuestion(
      makeExtracted({ id: 'doc-1:lec-01:q4', questionNumber: 'Q4', questionType: 'integer', answer: null, options: [] })
    );
    expect(missing.correctAnswer).toBe(MISSING_ANSWER_SENTINEL);
    expect(isMissingAnswer(missing)).toBe(true);
    expect(missing.tolerance).toBe(0);

    const msq = convertExtractedToBankQuestion(
      makeExtracted({ id: 'doc-1:lec-01:q3', questionNumber: 'Q3', questionType: 'multi-msq', answer: 'A,C' })
    );
    expect(msq.markingPartial).toBe(true);
    expect(isMissingAnswer(msq)).toBe(false);

    const subj = convertExtractedToBankQuestion(
      makeExtracted({ id: 'doc-1:lec-01:q5', questionNumber: 'Q5', questionType: 'long-subjective', answer: null, options: [] })
    );
    expect(subj.marksNegative).toBe(0);
  });

  it('syncs extracted lectures into questions bank with dedupe and preserves manual questions', async () => {
    const db = await DexieAdapter.open(`m4_qb_${generateId()}`);

    // Pre-existing manual question
    await db.upsertEntity(
      QUESTIONS_COLLECTION,
      'manual-1',
      JSON.stringify({
        id: 'manual-1',
        type: 'single-mcq',
        examId: 'custom',
        subject: 'Physics',
        chapter: 'Kinematics',
        topic: 'Projectile',
        difficulty: 'easy',
        stem: 'What is SI unit of force?',
        options: ['A: N', 'B: J'],
        correctAnswer: 'A',
        tolerance: 0,
        solution: 'Newton',
        tags: [],
        marksPositive: 4,
        marksNegative: -1,
        expectedSeconds: 60,
        source: 'Manual',
        license: 'Personal',
        isPyq: false,
        createdAt: new Date().toISOString()
      }),
      'default'
    );

    const extItems = [
      makeExtracted({ id: 'd1:lec-01:q1', documentId: 'd1', lectureLabel: 'Lecture 01', questionNumber: 'Q1', stem: 'Find moment of inertia of a solid sphere.' }),
      makeExtracted({ id: 'd2:lec-02:q1', documentId: 'd2', lectureLabel: 'Lecture 02', questionNumber: 'Q1', stem: 'Find angular momentum of a disc.' }),
      // Duplicate stem across a third document
      makeExtracted({ id: 'd3:lec-03:q9', documentId: 'd3', lectureLabel: 'Lecture 03', questionNumber: 'Q9', stem: 'find moment of inertia of a solid sphere!' }),
      // Missing answer item
      makeExtracted({ id: 'd2:lec-02:q2', documentId: 'd2', lectureLabel: 'Lecture 02', questionNumber: 'Q2', stem: 'Find radius in cm.', answer: null, options: [] })
    ];

    for (const item of extItems) {
      await db.upsertEntity(EXTRACTED_QUESTIONS_COLLECTION, item.id, JSON.stringify(item), 'default');
    }

    const sync1 = await syncExtractedQuestionsToBank(db, 'default', { skipDuplicates: true });
    expect(sync1.added).toBe(3);
    expect(sync1.duplicatesSkipped).toBe(1);
    expect(sync1.missingAnswersCount).toBe(1);

    // Re-sync updates existing IDs without inflating total count
    const sync2 = await syncExtractedQuestionsToBank(db, 'default', { skipDuplicates: true });
    expect(sync2.added).toBe(0);
    expect(sync2.updated).toBe(3);
    expect(sync2.duplicatesSkipped).toBe(1);

    const allBankRows = await db.listEntities(QUESTIONS_COLLECTION);
    expect(allBankRows).toHaveLength(4); // 1 manual + 3 unique extracted

    const parsed = allBankRows.map((r) => JSON.parse(r.data_json));
    const hierarchy = buildQuestionHierarchy(parsed);
    const rotChapter = hierarchy.find((c) => c.chapter === 'Rotational Motion')!;
    expect(rotChapter.totalQuestions).toBe(3);
    expect(rotChapter.lectures.map((l) => l.lectureLabel)).toEqual(['Lecture 01', 'Lecture 02']);
    expect(rotChapter.lectures[1]!.questions).toHaveLength(2);

    await db.close();
  });
});
