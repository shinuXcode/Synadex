import { describe, expect, it } from 'vitest';
import {
  computeFocusAnalytics,
  DASHBOARD_PRESETS,
  generateTimetableSlots,
  GOAL_TYPES,
  type StudyTask
} from '@synadex/core';

describe('Phase 2 & Phase 5 helpers', () => {
  it('defines all 11 goal types and 3 dashboard presets', () => {
    expect(GOAL_TYPES).toHaveLength(11);
    expect(DASHBOARD_PRESETS.minimal.length).toBeLessThan(DASHBOARD_PRESETS.balanced.length);
  });

  it('generates conflict-free timetable slots avoiding holiday and school blocks', () => {
    const tasks: StudyTask[] = [
      { id: 't1', title: 'Optics', subject: 'Physics', dueDate: '2026-12-28', estimatedMinutes: 60, priority: 'high', completed: false, recurring: 'none' },
      { id: 't2', title: 'Cell', subject: 'Biology', dueDate: '2026-12-28', estimatedMinutes: 90, priority: 'medium', completed: false, recurring: 'none' }
    ];
    const slots = generateTimetableSlots(
      tasks,
      '2026-12-28',
      90,
      ['2026-12-28'],
      [{ id: 'b1', label: 'School', startHour: '06:00', endHour: '14:00', days: 'Mon–Sat' }]
    );
    expect(slots).toHaveLength(2);
    expect(slots.every((s) => s.date !== '2026-12-28')).toBe(true);
    expect(slots[0]!.startTime).toBe('14:00');
  });

  it('computes all 8 local focus analytics metrics with non-shaming recommendations', () => {
    const nowMs = Date.UTC(2026, 11, 28, 12, 0, 0);
    const summary = computeFocusAnalytics(
      [
        { mode: 'Pomodoro', profile: 'Deep Work', subject: 'Biology', durationSec: 1500, interruptions: 3, completed: true, endedAt: '2026-12-28T09:30:00Z' },
        { mode: 'Deep Work', profile: 'School', subject: 'Physics', durationSec: 3000, interruptions: 1, completed: false, endedAt: '2026-12-20T09:15:00Z' }
      ],
      [{ worked: 'Quiet desk', distracted: 'Phone', nextStep: 'Put phone away', energy: 'Medium', createdAt: '2026-12-28T09:35:00Z' }],
      60,
      nowMs
    );
    expect(summary.totalFocusMin).toBe(75);
    expect(summary.totalSessions).toBe(2);
    expect(summary.totalInterruptions).toBe(4);
    expect(summary.distractionFrequency).toBe(2);
    expect(summary.topDistractor).toBe('Phone');
    expect(summary.completionRatePct).toBe(50);
    expect(summary.weeklyTrendMin.current7d).toBe(25);
    expect(summary.weeklyTrendMin.previous7d).toBe(50);
    expect(summary.weeklyTrendMin.deltaMin).toBe(-25);
    expect(summary.dailyFocusScore).toBeGreaterThan(0);
    expect(summary.recommendations.some((r) => /Phone/.test(r))).toBe(true);
  });
});
