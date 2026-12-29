import { describe, expect, it } from 'vitest';
import {
  BYOC_PROVIDERS,
  BYOC_SETUP_STEPS,
  CONNECT_MGMT_CONTROLS,
  CONNECT_SETUP_STEPS,
  detectSyncConflict,
  exportTasksToIcsWithRecurrence,
  importTasksFromIcsWithRecurrence,
  LIBRARY_CONTENT_TYPES,
  resolveSyncConflict
} from '@synadex/core';

describe('Phase 6 — Library, Connect (8-step), BYOC (7 providers), Conflicts & ICS RRULE', () => {
  it('exposes 12 library types, 7 BYOC providers, 7 setup steps, 8 Connect steps & 9 mgmt controls', () => {
    expect(LIBRARY_CONTENT_TYPES).toHaveLength(12);
    expect(BYOC_PROVIDERS).toHaveLength(7);
    expect(BYOC_SETUP_STEPS).toHaveLength(7);
    expect(CONNECT_SETUP_STEPS).toHaveLength(8);
    expect(CONNECT_MGMT_CONTROLS).toHaveLength(9);
  });

  it('detects divergent sync edits and resolves with zero silent overwrites', () => {
    // Identical hash => no conflict
    expect(
      detectSyncConflict({
        entityKey: 'note:1',
        baseHash: 'a',
        localHash: 'b',
        remoteHash: 'b',
        localSummary: 'L',
        remoteSummary: 'R',
        localUpdatedAt: 1,
        remoteUpdatedAt: 2
      })
    ).toBeNull();

    // Fast-forward remote (local == base) => no conflict
    expect(
      detectSyncConflict({
        entityKey: 'note:1',
        baseHash: 'a',
        localHash: 'a',
        remoteHash: 'c',
        localSummary: 'L',
        remoteSummary: 'R',
        localUpdatedAt: 1,
        remoteUpdatedAt: 2
      })
    ).toBeNull();

    // Divergent edits (neither matches base) => MUST raise explicit conflict
    const c = detectSyncConflict({
      entityKey: 'note:1',
      baseHash: 'a',
      localHash: 'local-new',
      remoteHash: 'remote-new',
      localSummary: 'My local edit',
      remoteSummary: 'Phone edit',
      localUpdatedAt: 100,
      remoteUpdatedAt: 110
    });
    expect(c).not.toBeNull();
    expect(c?.resolved).toBe(false);

    const both = resolveSyncConflict(c!, 'keep-both');
    expect(both.conflict.resolved).toBe(true);
    expect(both.outputs).toHaveLength(2);
    expect(both.outputs[1]?.key).toBe('note:1__remote-copy');

    const localOnly = resolveSyncConflict(c!, 'keep-local');
    expect(localOnly.outputs).toEqual([{ key: 'note:1', summary: 'My local edit', hash: 'local-new' }]);
  });

  it('round-trips ICS calendar files preserving DAILY and WEEKLY RRULE recurrence', () => {
    const ics = exportTasksToIcsWithRecurrence([
      { id: 't1', title: 'Daily Formula Drill', subject: 'Physics', dueDate: '2026-12-28', estimatedMinutes: 25, priority: 'high', recurring: 'daily' },
      { id: 't2', title: 'Sunday Full Mock', subject: 'All', dueDate: '2027-01-03', estimatedMinutes: 180, priority: 'high', recurring: 'weekly' }
    ]);
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('RRULE:FREQ=WEEKLY');
    const back = importTasksFromIcsWithRecurrence(ics);
    expect(back).toHaveLength(2);
    expect(back[0]?.recurring).toBe('daily');
    expect(back[1]?.recurring).toBe('weekly');
  });
});
