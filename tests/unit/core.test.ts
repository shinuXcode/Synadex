import { describe, expect, it } from 'vitest';
import {
  buildCommandIndex,
  buildSanitizedDiagnostics,
  canToggleModule,
  completeOnboarding,
  DEFAULT_ONBOARDING_STATE,
  DEFAULT_SETTINGS,
  getDefaultModuleStates,
  isWithinQuietHours,
  MODULE_MANIFESTS,
  NOTIFICATION_CATEGORY_LABELS,
  ONBOARDING_STEPS,
  restartOnboarding,
  searchCommandIndex,
  searchSettingsCategories,
  SETTINGS_CATEGORIES,
  shouldDeliverNotification,
  skipOnboarding
} from '@synadex/core';
import { detectDeviceCapabilities } from '@synadex/shared';

describe('Module Registry (22 modules)', () => {
  it('registers all 22 modules and prevents disabling required ones', () => {
    expect(MODULE_MANIFESTS).toHaveLength(22);
    const states = getDefaultModuleStates();
    expect(canToggleModule('core', false, states).ok).toBe(false);
    expect(canToggleModule('settings', false, states).ok).toBe(false);
    expect(canToggleModule('help-manual', false, states).ok).toBe(false);
  });

  it('enforces module dependency graph', () => {
    const states = getDefaultModuleStates();
    // question-bank depends on exam-engine; mock-tests depends on question-bank
    states['mock-tests'] = true;
    states['question-bank'] = true;
    expect(canToggleModule('question-bank', false, states).ok).toBe(false);
    states['mock-tests'] = false;
    expect(canToggleModule('question-bank', false, states).ok).toBe(true);
    states['question-bank'] = false;
    expect(canToggleModule('mock-tests', true, states).ok).toBe(false);
  });
});

describe('Settings & Onboarding', () => {
  it('exposes all 18 required Settings categories with working search', () => {
    expect(SETTINGS_CATEGORIES).toHaveLength(18);
    expect(searchSettingsCategories('sqlite').some((c) => c.id === 'storage')).toBe(true);
    expect(searchSettingsCategories('aes').some((c) => c.id === 'backup')).toBe(true);
    expect(searchSettingsCategories('encrypt').some((c) => c.id === 'backup')).toBe(true);
    expect(searchSettingsCategories('zzzz-nonexistent').length).toBe(0);
  });

  it('supports 12-step skippable and restartable onboarding', () => {
    expect(ONBOARDING_STEPS).toHaveLength(12);
    const skipped = skipOnboarding(DEFAULT_ONBOARDING_STATE, 1000);
    expect(skipped.completed).toBe(true);
    expect(skipped.skipped).toBe(true);
    const restarted = restartOnboarding(skipped);
    expect(restarted.completed).toBe(false);
    expect(restarted.currentStep).toBe(0);
    const completed = completeOnboarding(restarted, 2000);
    expect(completed.completed).toBe(true);
    expect(completed.skipped).toBe(false);
  });
});

describe('Notifications', () => {
  it('covers all 12 categories and respects midnight-wrapping quiet hours', () => {
    expect(Object.keys(NOTIFICATION_CATEGORY_LABELS)).toHaveLength(12);
    expect(isWithinQuietHours(new Date('2026-01-01T23:30:00'), '23:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(new Date('2026-01-01T06:59:00'), '23:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(new Date('2026-01-01T14:00:00'), '23:00', '07:00')).toBe(false);
  });

  it('blocks delivery during DND, disabled category, and frequency cap', () => {
    const daytime = new Date('2026-01-01T12:00:00');
    expect(shouldDeliverNotification('study', { ...DEFAULT_SETTINGS, dndEnabled: true }, 0, daytime).deliver).toBe(false);
    expect(shouldDeliverNotification('study', { ...DEFAULT_SETTINGS, disabledNotificationCategories: ['study'] }, 0, daytime).deliver).toBe(false);
    expect(shouldDeliverNotification('study', { ...DEFAULT_SETTINGS, maxNotificationsPerHour: 2 }, 2, daytime).deliver).toBe(false);
    expect(shouldDeliverNotification('study', DEFAULT_SETTINGS, 0, daytime).deliver).toBe(true);
  });
});

describe('Command Center & Sanitized Diagnostics', () => {
  it('ranks relevant command matches first', () => {
    const index = buildCommandIndex();
    const res = searchCommandIndex(index, 'backup');
    expect(res.length).toBeGreaterThan(0);
    expect(res[0]?.title.toLowerCase()).toContain('backup');
  });

  it('exports sanitized diagnostics without personal study fields', () => {
    const diag = buildSanitizedDiagnostics({
      estimate: {
        engine: 'dexie',
        usageBytes: 1024,
        quotaBytes: 102400,
        persisted: true,
        recordCounts: { app_settings: 1, module_states: 2, workspaces: 0, notifications: 0 }
      },
      capabilities: detectDeviceCapabilities(),
      enabledModuleCount: 14,
      totalModuleCount: 22
    });
    expect(diag.app).toBe('Synadex');
    expect(diag.note).toContain('zero personal');
    expect(diag.storage.activeEngine).toBe('dexie');
  });
});
