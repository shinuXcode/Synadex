import { describe, expect, it } from 'vitest';
import {
  analyticsToCsv,
  buildExamKnowledgeGraph,
  CHART_TYPES,
  computeLearningAnalytics,
  flashcardsToCsv,
  parseFlashcardsBulk,
  STARTER_EXAM_PACKS,
  STARTER_FORMULAS
} from '@synadex/core';
import { EXPANDED_EXAM_PACKS } from '@synadex/core/packs';

describe('Phase 4 — FSRS, 17 Analytics Metrics, 11 Charts & Non-JEE Knowledge Graph', () => {
  it('exposes all 11 required chart types', () => {
    expect(CHART_TYPES).toHaveLength(11);
    const ids = CHART_TYPES.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'line',
        'bar',
        'pie',
        'heatmap',
        'radar',
        'progress-ring',
        'sparkline',
        'histogram',
        'calendar',
        'subject-comparison',
        'time-trend'
      ])
    );
  });

  it('computes all 17 real-data learning analytics metrics with date & subject filtering and CSV export', () => {
    const nowMs = Date.UTC(2026, 11, 28, 12, 0, 0);
    const snap = computeLearningAnalytics({
      attempts: [
        {
          finishedAt: '2026-12-27T10:00:00Z',
          metrics: {
            totalQuestions: 10,
            attempted: 8,
            unattempted: 2,
            correct: 6,
            partial: 0,
            incorrect: 2,
            score: 22,
            maxScore: 40,
            percentage: 55,
            accuracyPct: 75,
            attemptRatePct: 80,
            negativeMarksLost: 2,
            positiveMarksEarned: 24,
            totalTimeSeconds: 600,
            timeLostSeconds: 120,
            avgTimePerQuestion: 60,
            avgTimeCorrect: 55,
            avgTimeIncorrect: 60,
            carelessMistakes: 1,
            conceptualMistakes: 1,
            guessingCount: 0,
            deltaScore: null,
            deltaPct: null,
            subjectBreakdown: [
              { subject: 'Biology', score: 22, maxScore: 40, correct: 6, incorrect: 2, unattempted: 2, accuracyPct: 75 }
            ],
            chapterBreakdown: [],
            topicBreakdown: [],
            difficultyBreakdown: []
          }
        }
      ],
      tasks: [
        { subject: 'Biology', dueDate: '2026-12-27', completed: true, estimatedMinutes: 45 },
        { subject: 'Biology', dueDate: '2026-12-28', completed: false, estimatedMinutes: 30 }
      ],
      focusSessions: [{ startedAt: '2026-12-27T08:00:00Z', durationSec: 1800, interruptions: 1, subject: 'Biology' }],
      mistakes: [{ subject: 'Biology', resolved: false, repeats: 2 }],
      cards: [{ deck: 'Biology Core', due: '2026-12-26T00:00:00Z', reps: 3, lapses: 0 }],
      formulaCount: STARTER_FORMULAS.length,
      totalEntities: 12,
      examSubjects: ['Biology', 'Physics', 'Chemistry'],
      daysWindow: 7,
      nowMs
    });

    expect(snap.metrics).toHaveLength(17);
    const byId = Object.fromEntries(snap.metrics.map((m) => [m.id, m.value]));
    expect(byId['focus-min']).toBe(30);
    expect(byId['task-pct']).toBe(50);
    expect(byId['mock-mean']).toBe(55);
    expect(byId['overall-acc']).toBe(75);
    expect(byId['fsrs-due']).toBe(1);
    expect(byId['fsrs-ret']).toBe(100);
    expect(byId['mistake-rep']).toBe(1);

    const csv = analyticsToCsv(snap);
    expect(csv.split('\n')).toHaveLength(18);
  });

  it('round-trips flashcards via CSV & JSON with comma-safe quoting', () => {
    const src = [
      { deck: 'Biology', kind: 'qa' as const, front: 'Cell, powerhouse?', back: 'Mitochondria', tags: ['cell', 'ncert'] },
      { deck: 'GATE CS', kind: 'formula' as const, front: 'Merge sort time?', back: 'O(n log n)', tags: ['algo'] }
    ];
    const csv = flashcardsToCsv(src);
    const parsedCsv = parseFlashcardsBulk(csv, 'csv');
    expect(parsedCsv.errors).toHaveLength(0);
    expect(parsedCsv.cards[0]?.front).toBe('Cell, powerhouse?');
    expect(parsedCsv.cards[0]?.tags).toEqual(['cell', 'ncert']);

    const parsedJson = parseFlashcardsBulk(JSON.stringify(src), 'json');
    expect(parsedJson.errors).toHaveLength(0);
    expect(parsedJson.cards).toHaveLength(2);
  });

  it('builds dynamic non-JEE knowledge graphs (e.g. NEET UG & GATE CS) with prereq gaps', () => {
    const neet = STARTER_EXAM_PACKS.find((e) => e.id === 'pack-neet-ug')!;
    const gate = EXPANDED_EXAM_PACKS.find((e) => e.id === 'pack-gate-cs')!;

    const neetKg = buildExamKnowledgeGraph({
      exam: neet,
      mistakes: [{ subject: 'Biology', resolved: false, conceptLink: 'Cell Cycle' }],
      cards: [{ deck: 'Biology', front: 'Mitosis phases', lapses: 1 }],
      formulas: STARTER_FORMULAS,
      tasks: [{ title: 'Revise Genetics', subject: 'Biology', completed: false }],
      notes: [{ title: 'NCERT Bio Ch 10', subject: 'Biology' }],
      questions: [{ subject: 'Biology', topic: 'Cell Cycle' }]
    });
    expect(neetKg.nodes.some((n) => n.data.label === 'NEET UG')).toBe(true);
    expect(neetKg.nodes.some((n) => n.data.label === 'Biology')).toBe(true);
    expect(neetKg.nodes.some((n) => n.data.label === 'JEE Main')).toBe(false);
    expect(neetKg.recommendedNextTopic).toContain('Biology');

    const gateKg = buildExamKnowledgeGraph({
      exam: gate,
      mistakes: [],
      cards: [],
      formulas: STARTER_FORMULAS,
      tasks: [],
      notes: [],
      questions: []
    });
    expect(gateKg.nodes.some((n) => n.data.label === 'GATE CS & IT')).toBe(true);
    expect(gateKg.nodes.some((n) => n.data.label === 'Algorithms & DS')).toBe(true);
  });
});
