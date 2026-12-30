import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DexieAdapter } from '@synadex/database';
import {
  EXTRACTED_THEORY_COLLECTION,
  type ExtractedTheoryRecord
} from '../../packages/core/src/intelligence';
import {
  QUESTIONS_COLLECTION,
  type AutoBankQuestionRecord
} from '../../packages/core/src/questionBank';
import {
  buildChapterFormulaSheets,
  buildEnrichedTheoryItems,
  buildRevisionCardDrafts,
  buildTheoryHierarchy,
  findRelatedTheoryForQuestion,
  FLASHCARDS_COLLECTION,
  formatFormulaSheetMarkdown,
  loadTheoryLibrary,
  normalizeFormulaFingerprint,
  saveTheoryItemUserState,
  syncRevisionCardsToFlashcards
} from '../../packages/core/src/theoryEngine';

function makeTheory(overrides: Partial<ExtractedTheoryRecord> & Pick<ExtractedTheoryRecord, 'id' | 'title' | 'content' | 'kind'>): ExtractedTheoryRecord {
  return {
    documentId: 'doc-lec-05',
    workspaceId: 'ws-default',
    filename: 'Physics_Rotational_Motion_Lecture_05.pdf',
    subject: 'Physics',
    chapter: 'Rotational Motion',
    topic: 'Torque',
    lectureLabel: 'Lecture 05',
    formulas: [],
    sourcePages: [2],
    bboxes: [],
    confidence: 0.9,
    needsReview: false,
    reviewReasons: [],
    extractionMethod: 'deterministic-layout-v1',
    verifiedByUser: false,
    updatedAt: '2026-12-30T00:00:00.000Z',
    ...overrides
  };
}

function makeQuestion(overrides: Partial<AutoBankQuestionRecord> & Pick<AutoBankQuestionRecord, 'id' | 'stem'>): AutoBankQuestionRecord {
  return {
    type: 'single-mcq',
    examId: 'auto-extracted',
    subject: 'Physics',
    chapter: 'Rotational Motion',
    topic: 'Torque',
    difficulty: 'medium',
    options: ['A: 10 N·m', 'B: 20 N·m'],
    correctAnswer: 'B',
    tolerance: 0,
    solution: '',
    tags: ['auto-extracted', 'lec:Lecture 05'],
    marksPositive: 4,
    marksNegative: -1,
    markingPartial: false,
    expectedSeconds: 120,
    source: 'PW Lecture 05',
    license: 'User-imported',
    isPyq: false,
    createdAt: '2026-12-30T00:00:00.000Z',
    lectureLabel: 'Lecture 05',
    questionNumber: 'Q1',
    ...overrides
  };
}

describe('M6 — Theory & Formula Intelligence Engine', () => {
  it('organizes extracted theory strictly as Subject -> Chapter -> Topic -> Lecture -> Content Type and links related questions', () => {
    const theory: ExtractedTheoryRecord[] = [
      makeTheory({
        id: 't-def-1',
        kind: 'definition',
        title: 'Definition: Torque',
        content: 'Torque is the rotational analogue of force producing angular acceleration.',
        formulas: ['τ = I α'],
        sourcePages: [2]
      }),
      makeTheory({
        id: 't-thm-1',
        kind: 'theorem',
        title: 'Theorem: Parallel Axis',
        content: 'Moment of inertia about a parallel axis is I = I_cm + M d^2.',
        formulas: ['I = I_cm + M d^2'],
        topic: 'Moment of Inertia',
        sourcePages: [4]
      })
    ];
    const questions: AutoBankQuestionRecord[] = [
      makeQuestion({
        id: 'q-lec05-1',
        stem: 'Calculate the torque when angular acceleration is 4 rad/s^2.',
        questionNumber: 'Q1'
      }),
      makeQuestion({
        id: 'q-other-1',
        subject: 'Chemistry',
        chapter: 'Chemical Bonding',
        topic: 'Hybridization',
        lectureLabel: 'Lecture 01',
        tags: ['lec:Lecture 01'],
        stem: 'Determine the hybridization of SF6 molecule.',
        questionNumber: 'Q9'
      })
    ];

    const enriched = buildEnrichedTheoryItems(theory, new Map(), questions);
    const hierarchy = buildTheoryHierarchy(enriched);

    expect(hierarchy).toHaveLength(1);
    expect(hierarchy[0]?.subject).toBe('Physics');
    expect(hierarchy[0]?.chapter).toBe('Rotational Motion');
    expect(hierarchy[0]?.totalItems).toBe(2);
    expect(hierarchy[0]?.topics.map((t) => t.topic)).toEqual(['Moment of Inertia', 'Torque']);

    const torqueItem = enriched.find((i) => i.id === 't-def-1')!;
    expect(torqueItem.relatedQuestions).toHaveLength(1);
    expect(torqueItem.relatedQuestions[0]?.id).toBe('q-lec05-1');
    expect(torqueItem.relatedQuestions[0]?.matchReason).toBe('same-lecture');
  });

  it('builds chapter-wise formula sheets, detects cross-lecture duplicates, preserves variant forms, and leaves missing units/conditions null', () => {
    expect(normalizeFormulaFingerprint('τ = I · α')).toBe(normalizeFormulaFingerprint('τ=I*α'));

    const theory: ExtractedTheoryRecord[] = [
      makeTheory({
        id: 'f-l05-1',
        kind: 'formula',
        title: 'Torque Equation',
        content: 'τ = I α',
        formulas: ['τ = I α'],
        lectureLabel: 'Lecture 05',
        sourcePages: [2]
      }),
      makeTheory({
        id: 'f-l06-dup',
        documentId: 'doc-lec-06',
        kind: 'formula',
        title: 'Torque Relation (Recap)',
        content: 'τ = I * α',
        formulas: ['τ = I * α'],
        lectureLabel: 'Lecture 06',
        sourcePages: [1],
        confidence: 0.95
      }),
      makeTheory({
        id: 'f-l06-variant',
        documentId: 'doc-lec-06',
        kind: 'formula',
        title: 'Angular Acceleration Form',
        content: 'α = τ / I when rigid body rotates about fixed axis',
        formulas: ['α = τ / I'],
        lectureLabel: 'Lecture 06',
        sourcePages: [3]
      })
    ];

    const enriched = buildEnrichedTheoryItems(theory, new Map(), []);
    const sheets = buildChapterFormulaSheets(enriched, []);

    expect(sheets).toHaveLength(1);
    const sheet = sheets[0]!;
    expect(sheet.formulas).toHaveLength(2); // Exact duplicate merged, algebraic variant preserved!
    expect(sheet.duplicateGroupsCount).toBe(1);

    const torque = sheet.formulas.find((f) => f.expression === 'τ = I α')!;
    expect(torque.duplicateCount).toBe(2);
    expect(torque.occurrences.map((o) => o.lectureLabel)).toEqual(['Lecture 05', 'Lecture 06']);
    expect(torque.isVariantForm).toBe(true);
    expect(torque.units).toBeNull(); // Never fabricated!
    expect(torque.conditions).toBeNull(); // Never fabricated!
    expect(torque.variablesInferred).toBe(true);

    const alphaVariant = sheet.formulas.find((f) => f.expression === 'α = τ / I')!;
    expect(alphaVariant.isVariantForm).toBe(true);
    expect(alphaVariant.conditions).toMatch(/when rigid body rotates/i);
  });

  it('persists bookmarks/status and generates idempotent revision cards without overwriting existing cards', async () => {
    const adapter = await DexieAdapter.open(`synadex_m6_test_${Date.now()}`);
    const ws = 'ws-default';

    const t1 = makeTheory({
      id: 't-note-1',
      kind: 'note',
      title: 'Note: Right Hand Rule',
      content: 'Curl fingers in rotation direction to find torque vector direction.',
      formulas: ['τ = r × F'],
      sourcePages: [5]
    });
    const q1 = makeQuestion({ id: 'q-1', stem: 'Find torque vector using right hand rule.' });

    await adapter.upsertEntity(EXTRACTED_THEORY_COLLECTION, t1.id, JSON.stringify(t1), ws);
    await adapter.upsertEntity(QUESTIONS_COLLECTION, q1.id, JSON.stringify(q1), ws);

    await saveTheoryItemUserState(adapter, ws, {
      itemId: t1.id,
      bookmarked: true,
      revisionStatus: 'revised',
      masteryStatus: 'mastered',
      updatedAt: '2026-12-30T00:00:00.000Z'
    });

    const loaded = await loadTheoryLibrary(adapter, ws);
    expect(loaded.items).toHaveLength(1);
    expect(loaded.bookmarkedCount).toBe(1);
    expect(loaded.revisedCount).toBe(1);
    expect(loaded.totalFormulas).toBe(1);
    expect(loaded.items[0]?.relatedQuestions[0]?.id).toBe('q-1');

    // First card sync creates 1 theory card + 1 formula card.
    const drafts = buildRevisionCardDrafts(loaded.items, loaded.formulaSheets);
    expect(drafts).toHaveLength(2);

    const first = await syncRevisionCardsToFlashcards(adapter, ws, drafts, () => ({ reps: 0, lapses: 0 }));
    expect(first.created).toBe(2);
    expect(first.skippedExisting).toBe(0);

    // Simulate user review progress on the first card.
    const targetCardId = drafts[0]!.id;
    await adapter.upsertEntity(
      FLASHCARDS_COLLECTION,
      targetCardId,
      JSON.stringify({ front: 'USER EDITED FRONT', back: 'USER BACK', fsrsState: { reps: 5, lapses: 1 } }),
      ws
    );

    // Second card sync MUST skip existing cards and preserve user edits/FSRS state.
    const second = await syncRevisionCardsToFlashcards(adapter, ws, drafts, () => ({ reps: 0, lapses: 0 }));
    expect(second.created).toBe(0);
    expect(second.skippedExisting).toBe(2);

    const rows = await adapter.listEntities(FLASHCARDS_COLLECTION, ws);
    const preserved = JSON.parse(rows.find((r) => r.id === targetCardId)!.data_json) as {
      front: string;
      fsrsState: { reps: number };
    };
    expect(preserved.front).toBe('USER EDITED FRONT');
    expect(preserved.fsrsState.reps).toBe(5);
  });

  it('finds related theory for post-submission review and exports chapter formula sheets as honest Markdown', () => {
    const theory: ExtractedTheoryRecord[] = [
      makeTheory({
        id: 't-rel-1',
        kind: 'definition',
        title: 'Definition: Torque',
        content: 'Torque equals I alpha for rotational motion.',
        formulas: ['τ = I α'],
        sourcePages: [2]
      })
    ];
    const rel = findRelatedTheoryForQuestion(
      { subject: 'Physics', chapter: 'Rotational Motion', lectureLabel: 'Lecture 05', stem: 'Find torque from alpha.' },
      theory
    );
    expect(rel).toHaveLength(1);
    expect(rel[0]?.id).toBe('t-rel-1');

    const sheets = buildChapterFormulaSheets(buildEnrichedTheoryItems(theory, new Map(), []), []);
    const md = formatFormulaSheetMarkdown(sheets[0]!);
    expect(md).toContain('# Physics — Rotational Motion Formula Sheet');
    expect(md).toContain('$$τ = I α$$');
    expect(md).toContain('Not specified in source');
    expect(md).toContain('symbols inferred from expression');
  });
});
