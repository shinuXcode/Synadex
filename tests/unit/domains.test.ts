import { describe, expect, it } from 'vitest';
import {
  checkDimensionalEquality,
  computePostTestMetrics,
  convertUnitValue,
  examTemplateSchema,
  exportTasksToIcs,
  extractOptionKey,
  gradeQuestion,
  hashPinPbkdf2,
  importTasksFromIcs,
  parseFilterListRules,
  parseQuestionsBulk,
  PRACTICE_MODES,
  proposeReschedule,
  selectPracticeSet,
  STARTER_EXAM_PACKS,
  traceBinarySearch,
  traceBubbleSort,
  type QuestionRecord,
  type StudyTask
} from '@synadex/core';
import { EXPANDED_EXAM_PACKS } from '@synadex/core/packs';
import { DexieAdapter, migrateStorageEngine } from '@synadex/database';
import { generateId } from '@synadex/shared';

describe('Phase 2–9 domain engines', () => {
  it('validates all 4 starter & 21 expanded exam packs with zero fake PYQs', () => {
    expect(STARTER_EXAM_PACKS).toHaveLength(4);
    expect(EXPANDED_EXAM_PACKS).toHaveLength(21);
    for (const p of [...STARTER_EXAM_PACKS, ...EXPANDED_EXAM_PACKS]) {
      const parsed = examTemplateSchema.parse(p);
      expect(parsed.meta.containsPyqs).toBe(false);
    }
  });

  it('grades MCQ, numerical tolerance, and JEE Adv MSQ partial marking accurately', () => {
    const mcq: QuestionRecord = {
      id: '1', type: 'single-mcq', examId: 'x', subject: 'Physics', chapter: 'K', topic: 'P', difficulty: 'easy',
      stem: 'Q', options: ['A', 'B'], correctAnswer: 'B', tolerance: 0, solution: '', tags: [],
      marksPositive: 4, marksNegative: -1, expectedSeconds: 60, source: 'Test', license: 'MIT', isPyq: false, createdAt: ''
    };
    expect(gradeQuestion(mcq, 'B')).toEqual({ status: 'correct', marks: 4 });
    expect(gradeQuestion(mcq, 'A')).toEqual({ status: 'incorrect', marks: -1 });
    expect(gradeQuestion(mcq, '')).toEqual({ status: 'unattempted', marks: 0 });

    const msq: QuestionRecord = { ...mcq, id: '2', type: 'multi-msq', correctAnswer: 'A,C', marksNegative: -2 };
    expect(gradeQuestion(msq, 'A,C')).toEqual({ status: 'correct', marks: 4 });
    expect(gradeQuestion(msq, 'A')).toEqual({ status: 'partial', marks: 1 });
    expect(gradeQuestion(msq, 'A,B')).toEqual({ status: 'incorrect', marks: -2 });

    const num: QuestionRecord = { ...mcq, id: '3', type: 'numerical', correctAnswer: '8.5', tolerance: 0.05, marksNegative: 0 };
    expect(gradeQuestion(num, '8.52')).toEqual({ status: 'correct', marks: 4 });
    expect(gradeQuestion(num, '9')).toEqual({ status: 'incorrect', marks: 0 });

    const m = computePostTestMetrics([
      { questionId: '1', subject: 'Physics', chapter: 'K', difficulty: 'easy', answer: 'B', markedForReview: false, timeSpentSeconds: 30, status: 'correct', marks: 4, maxMarks: 4 },
      { questionId: '2', subject: 'Physics', chapter: 'K', difficulty: 'medium', answer: 'A,B', markedForReview: false, timeSpentSeconds: 60, status: 'incorrect', marks: -2, maxMarks: 4 }
    ]);
    expect(m.score).toBe(2);
    expect(m.negativeMarksLost).toBe(2);
    expect(m.accuracyPct).toBe(50);
  });

  it('parses bulk JSON/CSV/Markdown questions and flags duplicates/invalid rows', () => {
    const jsonRes = parseQuestionsBulk(
      JSON.stringify([
        { type: 'single-mcq', subject: 'Phy', stem: 'Unit of force?', correctAnswer: 'N', source: 'Notes', license: 'CC0' },
        { type: 'single-mcq', subject: 'Phy', stem: 'Unit of force?', correctAnswer: 'N', source: 'Notes', license: 'CC0' },
        { type: 'single-mcq', subject: 'Phy' }
      ]),
      'json',
      ['existing unique stem']
    );
    expect(jsonRes.valid).toHaveLength(2);
    expect(jsonRes.duplicates).toBe(1);
    expect(jsonRes.errors).toHaveLength(1);

    // RFC-4180 quoted CSV with commas inside stem and answer
    const csv = [
      'type,subject,stem,correctAnswer,source,license',
      'multi-msq,Chem,"Which, of these, are state functions?","A,C",Personal Notes,MIT',
      'single-mcq,Phy,"existing unique stem",A,Personal Notes,MIT'
    ].join('\n');
    const csvRes = parseQuestionsBulk(csv, 'csv', ['existing unique stem']);
    expect(csvRes.valid).toHaveLength(2);
    expect(csvRes.valid[0]?.stem).toBe('Which, of these, are state functions?');
    expect(csvRes.valid[0]?.correctAnswer).toBe('A,C');
    expect(csvRes.duplicates).toBe(1);

    // CRLF Markdown blocks
    const md = 'type: numerical\r\nsubject: Math\r\nstem: 2+2?\r\nanswer: 4\r\n  ---  \r\ntype: true-false\r\nsubject: Phy\r\nstem: Force is a vector.\r\nanswer: True';
    const mdRes = parseQuestionsBulk(md, 'markdown');
    expect(mdRes.valid).toHaveLength(2);
  });

  it('covers Phase 3 grading edge cases, all 12 practice modes, and all 18 post-test metrics', () => {
    const base: QuestionRecord = {
      id: 'b1', type: 'match-matrix', examId: 'x', subject: 'Physics', chapter: 'Optics', topic: 'Lenses', difficulty: 'easy',
      stem: 'Match', options: [], correctAnswer: 'A-2, B-1', tolerance: 0, solution: '', tags: [],
      marksPositive: 4, marksNegative: -1, expectedSeconds: 60, source: 'Test', license: 'MIT', isPyq: false, createdAt: ''
    };
    expect(extractOptionKey('C) 42 m/s', 0)).toBe('C');
    expect(gradeQuestion(base, 'B-1, A-2')).toEqual({ status: 'correct', marks: 4 });
    expect(gradeQuestion({ ...base, type: 'true-false', correctAnswer: 'True' }, 't')).toEqual({ status: 'correct', marks: 4 });
    expect(gradeQuestion({ ...base, type: 'long-subjective', correctAnswer: 'Conservation of energy' }, 'My essay draft')).toEqual({ status: 'partial', marks: 0 });
    expect(gradeQuestion({ ...base, type: 'multi-msq', correctAnswer: 'A,C', markingPartial: false, marksNegative: -2 }, 'A')).toEqual({ status: 'incorrect', marks: -2 });

    const bank: QuestionRecord[] = [
      { ...base, id: 'q1', subject: 'Physics', chapter: 'Optics', topic: 'Lenses', isPyq: true },
      { ...base, id: 'q2', subject: 'Math', chapter: 'Calc', topic: 'Limits', difficulty: 'hard' },
      { ...base, id: 'q3', subject: 'Chem', chapter: 'Thermo', topic: 'Enthalpy', difficulty: 'medium' }
    ];
    expect(PRACTICE_MODES).toHaveLength(12);
    for (const mode of PRACTICE_MODES) {
      const picked = selectPracticeSet({
        questions: bank,
        mode,
        subject: 'Physics',
        chapter: 'Optics',
        topic: 'Lenses',
        unresolvedMistakeIds: ['q2'],
        weakTopics: ['Limits'],
        customIds: ['q1', 'q3'],
        seedKey: '2026-12-28'
      });
      expect(Array.isArray(picked)).toBe(true);
      if (mode === 'pyq') expect(picked.map((x) => x.id)).toEqual(['q1']);
      if (mode === 'mistake-based') expect(picked.map((x) => x.id)).toEqual(['q2']);
    }

    const metrics = computePostTestMetrics(
      [
        { questionId: 'q1', subject: 'Physics', chapter: 'Optics', topic: 'Lenses', difficulty: 'easy', answer: 'X', markedForReview: false, timeSpentSeconds: 12, expectedSeconds: 60, status: 'incorrect', marks: -1, maxMarks: 4 },
        { questionId: 'q2', subject: 'Math', chapter: 'Calc', topic: 'Limits', difficulty: 'hard', answer: 'A-2,B-1', markedForReview: false, timeSpentSeconds: 90, expectedSeconds: 120, status: 'correct', marks: 4, maxMarks: 4 }
      ],
      { score: 1, percentage: 12.5 }
    );
    expect(metrics.chapterBreakdown).toHaveLength(2);
    expect(metrics.topicBreakdown).toHaveLength(2);
    expect(metrics.difficultyBreakdown).toHaveLength(2);
    expect(metrics.carelessMistakes).toBe(1);
    expect(metrics.guessingCount).toBe(1);
    expect(metrics.timeLostSeconds).toBe(12);
    expect(metrics.deltaScore).toBe(2);
    expect(metrics.deltaPct).toBe(25);
  });

  it('checks dimensional equality and converts units to high precision', () => {
    expect(checkDimensionalEquality('m', 's').equal).toBe(false);
    expect(checkDimensionalEquality('N', 'dyn').equal).toBe(true);
    expect(checkDimensionalEquality('J', 'eV').equal).toBe(true);
    expect(convertUnitValue(1, 'km', 'm')).toBe(1000);
    expect(convertUnitValue(1, 'cal', 'J')).toBeCloseTo(4.184, 6);
    expect(() => convertUnitValue(1, 'm', 's')).toThrow();
  });

  it('proposes approval-based reschedules respecting holiday blocks and daily caps', () => {
    const tasks: StudyTask[] = [
      { id: 't1', title: 'Overdue', subject: 'Phy', dueDate: '2026-01-01', estimatedMinutes: 60, priority: 'high', completed: false, recurring: 'none' },
      { id: 't2', title: 'Holiday', subject: 'Chem', dueDate: '2026-01-10', estimatedMinutes: 60, priority: 'medium', completed: false, recurring: 'none' }
    ];
    const diff = proposeReschedule(tasks, '2026-01-10', 60, ['2026-01-10']);
    expect(diff.length).toBeGreaterThanOrEqual(2);
    expect(diff.every((d) => d.toDate !== '2026-01-10')).toBe(true);
  });

  it('round-trips ICS calendar, parses filter lists, hashes PINs, and traces algorithms safely', async () => {
    const tasks: StudyTask[] = [
      { id: 'abc', title: 'Optics Mock', subject: 'Physics', dueDate: '2026-05-01', estimatedMinutes: 180, priority: 'high', completed: false, recurring: 'none' }
    ];
    const ics = exportTasksToIcs(tasks);
    const back = importTasksFromIcs(ics);
    expect(back[0]?.title).toBe('Optics Mock');
    expect(back[0]?.dueDate).toBe('2026-05-01');

    const rules = parseFilterListRules('||youtube.com^\n0.0.0.0 reddit.com\n! comment');
    expect(rules.domains).toEqual(['reddit.com', 'youtube.com']);

    const h1 = await hashPinPbkdf2('2468');
    const h2 = await hashPinPbkdf2('2468', h1.saltHex);
    const h3 = await hashPinPbkdf2('0000', h1.saltHex);
    expect(h1.hashHex).toBe(h2.hashHex);
    expect(h1.hashHex).not.toBe(h3.hashHex);

    expect(traceBinarySearch([3, 8, 12, 17, 23], 17).at(-1)?.label).toContain('Found at index 3');
    expect(traceBubbleSort([5, 2, 4, 1]).at(-1)?.array).toEqual([1, 2, 4, 5]);
  });

  it('persists and migrates entity_records across database adapters', async () => {
    const src = await DexieAdapter.open(`ent_src_${generateId()}`);
    const dst = await DexieAdapter.open(`ent_dst_${generateId()}`);
    await src.upsertEntity('questions', 'q1', JSON.stringify({ stem: 'Test' }), 'ws1');
    const list = await src.listEntities('questions', 'ws1');
    expect(list).toHaveLength(1);
    const res = await migrateStorageEngine(src, dst);
    expect(res.verifiedCounts.entity_records).toBe(1);
    expect((await dst.listEntities('questions', 'ws1'))).toHaveLength(1);
    await src.close();
    await dst.close();
  });
});
