import { describe, expect, it } from 'vitest';
import {
  detectAnswerMaskRegions,
  gradePracticeSubmission,
  listQuestionAttempts,
  recordQuestionAttempt,
  sanitizeQuestionForPractice
} from '@synadex/core/practice';
import { MISSING_ANSWER_SENTINEL } from '@synadex/core/question-bank';
import type { QuestionRecord } from '@synadex/core';
import type { DocumentPageRegion } from '@synadex/core/ocr';
import { DexieAdapter } from '@synadex/database';
import { generateId } from '@synadex/shared';

function makeQ(overrides: Partial<QuestionRecord> = {}): QuestionRecord {
  return {
    id: overrides.id ?? 'doc1:lec-05:q1',
    type: overrides.type ?? 'single-mcq',
    examId: 'auto-extracted',
    subject: 'Physics',
    chapter: 'Rotation',
    topic: 'Torque',
    difficulty: 'medium',
    stem: overrides.stem ?? 'Find force F = ma for m=2, a=10. Ans: B',
    options: overrides.options ?? ['A: 10 N', 'B: 20 N Solution: 2*10'],
    correctAnswer: overrides.correctAnswer ?? 'B',
    tolerance: 0,
    solution: overrides.solution ?? 'F = ma = 20 N',
    explanation: overrides.explanation ?? 'Teacher detailed derivation',
    tags: overrides.tags ?? ['doc:doc1', 'lec:Lecture 05', 'pages:1,2', 'ans:teacher-provided'],
    marksPositive: 4,
    marksNegative: -1,
    markingPartial: true,
    expectedSeconds: 120,
    source: 'Lecture 05 · Q1',
    license: 'Personal',
    isPyq: false,
    createdAt: new Date().toISOString()
  };
}

describe('M5 — Hidden Answer, Zero Leakage & Masking Engine', () => {
  it('strips answers, solutions, explanations, and inline leaks from Practice Mode payloads', () => {
    const q = makeQ();
    const safe = sanitizeQuestionForPractice(q);

    expect('correctAnswer' in safe).toBe(false);
    expect('solution' in safe).toBe(false);
    expect('explanation' in safe).toBe(false);
    expect(safe.stem).toBe('Find force F = ma for m=2, a=10.');
    expect(safe.options[1]).toBe('B: 20 N');
    expect(safe.sourceDocumentId).toBe('doc1');
    expect(safe.sourcePages).toEqual([1, 2]);
    expect(safe.lectureLabel).toBe('Lecture 05');
    expect(safe.answerUnavailable).toBe(false);
  });

  it('grades missing-answer questions without penalizing students or marking incorrect', () => {
    const missingQ = makeQ({
      id: 'q-miss',
      type: 'integer',
      correctAnswer: MISSING_ANSWER_SENTINEL,
      tags: ['answer-unavailable']
    });
    expect(gradePracticeSubmission(missingQ, '42')).toEqual({
      status: 'awaiting-verification',
      marks: 0,
      maxMarks: 0
    });

    const mcq = makeQ({ correctAnswer: 'B' });
    expect(gradePracticeSubmission(mcq, 'B')).toEqual({ status: 'correct', marks: 4, maxMarks: 4 });
    expect(gradePracticeSubmission(mcq, 'A')).toEqual({ status: 'incorrect', marks: -1, maxMarks: 4 });
    expect(gradePracticeSubmission(mcq, '')).toEqual({ status: 'unattempted', marks: 0, maxMarks: 4 });

    const msq = makeQ({ type: 'multi-msq', correctAnswer: 'A,C' });
    expect(gradePracticeSubmission(msq, 'A')).toEqual({ status: 'partial', marks: 1, maxMarks: 4 });
  });

  it('detects answer/solution bounding-box regions for redaction masking and stops at question boundaries', () => {
    const regions: DocumentPageRegion[] = [
      { id: 'r1', bbox: { x: 0.05, y: 0.1, w: 0.8, h: 0.05 }, kind: 'text', text: 'Q1. Calculate force.', confidence: 0.96, verifiedByUser: false, userCorrected: false },
      { id: 'r2', bbox: { x: 0.05, y: 0.16, w: 0.6, h: 0.04 }, kind: 'text', text: 'A) 10 N B) 20 N', confidence: 0.96, verifiedByUser: false, userCorrected: false },
      { id: 'r3', bbox: { x: 0.05, y: 0.22, w: 0.7, h: 0.05 }, kind: 'text', text: 'Solution: F = ma = 20 N', confidence: 0.95, verifiedByUser: false, userCorrected: false },
      { id: 'r4', bbox: { x: 0.05, y: 0.28, w: 0.3, h: 0.04 }, kind: 'text', text: 'Answer: B', confidence: 0.95, verifiedByUser: false, userCorrected: false },
      { id: 'r5', bbox: { x: 0.05, y: 0.38, w: 0.8, h: 0.05 }, kind: 'text', text: 'Q2. Define torque.', confidence: 0.96, verifiedByUser: false, userCorrected: false },
      { id: 'r6', bbox: { x: 0.05, y: 0.44, w: 0.6, h: 0.04 }, kind: 'text', text: 'Ans: τ = r × F', confidence: 0.95, verifiedByUser: false, userCorrected: false },
      { id: 'r7', bbox: { x: 0.05, y: 0.52, w: 0.8, h: 0.05 }, kind: 'text', text: 'Definition: Angular momentum is L = I ω.', confidence: 0.95, verifiedByUser: false, userCorrected: false }
    ];

    const allMasks = detectAnswerMaskRegions(regions);
    expect(allMasks).toHaveLength(3); // r3, r4, r6 (stops at Definition: boundary r7!)

    const q1Masks = detectAnswerMaskRegions(regions, 'Q1');
    expect(q1Masks).toHaveLength(2); // r3, r4 ONLY (stops before Q2!)
    expect(q1Masks[0]?.y).toBe(0.22);
    expect(q1Masks[1]?.y).toBe(0.28);
  });

  it('persists per-question attempt history cleanly for retry & analytics', async () => {
    const db = await DexieAdapter.open(`m5_att_${generateId()}`);
    await recordQuestionAttempt(db, 'default', {
      questionId: 'q-1',
      submittedAnswer: 'A',
      status: 'incorrect',
      marks: -1,
      maxMarks: 4,
      timeSpentSeconds: 45,
      attemptedAt: '2026-12-30T03:00:00.000Z',
      sessionTitle: 'First Try'
    });
    await recordQuestionAttempt(db, 'default', {
      questionId: 'q-1',
      submittedAnswer: 'B',
      status: 'correct',
      marks: 4,
      maxMarks: 4,
      timeSpentSeconds: 30,
      attemptedAt: '2026-12-30T03:10:00.000Z',
      sessionTitle: 'Retry'
    });

    const history = await listQuestionAttempts(db, 'q-1', 'default');
    expect(history).toHaveLength(2);
    expect(history[0]?.status).toBe('correct');
    expect(history[1]?.status).toBe('incorrect');

    await db.close();
  });
});
