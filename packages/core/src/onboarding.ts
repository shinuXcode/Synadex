import type { OnboardingState } from '@synadex/shared';

export interface OnboardingStepDef {
  step: number;
  id: string;
  title: string;
  description: string;
  skippable: boolean;
  optionalNote?: string;
}

export const ONBOARDING_STEPS: OnboardingStepDef[] = [
  { step: 0, id: 'welcome', title: 'Welcome to Synadex', description: 'Local-first, offline-ready study workspace. Zero account or subscription required.', skippable: false },
  { step: 1, id: 'language', title: 'Choose Language', description: 'Select English, Hindi, or Hinglish for the interface.', skippable: true },
  { step: 2, id: 'exam', title: 'Choose Examination', description: 'Pick your target exam label (template packs unlock in Phase 2).', skippable: true },
  { step: 3, id: 'level', title: 'Class or Preparation Level', description: 'Helps tailor defaults and planning views.', skippable: true },
  { step: 4, id: 'target-date', title: 'Target Examination Date', description: 'Optional countdown target date.', skippable: true },
  { step: 5, id: 'daily-hours', title: 'Daily Study Availability', description: 'Set your preferred daily study goal in minutes.', skippable: true },
  { step: 6, id: 'subjects', title: 'Choose Focus Subjects', description: 'Optional subject labels for your workspace.', skippable: true },
  { step: 7, id: 'mode', title: 'Preferred Study Mode', description: 'Standard, Focus, or Revision default.', skippable: true },
  { step: 8, id: 'dashboard', title: 'Dashboard Preset', description: 'Minimal, Balanced, or Comprehensive layout preference.', skippable: true },
  { step: 9, id: 'byoc', title: 'Optional BYOC Storage', description: 'Cloud sync arrives in Phase 6 — no account needed today.', skippable: true, optionalNote: 'Deferred until Phase 6' },
  { step: 10, id: 'connect', title: 'Optional App Connections', description: 'Snotee & Connect arrive in Phase 6 as optional integrations.', skippable: true, optionalNote: 'Deferred until Phase 6' },
  { step: 11, id: 'focus', title: 'Optional Focus Shield', description: 'Web timers arrive in Phase 5; native OS blocking in Phase 11A/B.', skippable: true, optionalNote: 'Deferred until Phase 5' }
];

export const DEFAULT_ONBOARDING_STATE: OnboardingState = {
  completed: false,
  skipped: false,
  currentStep: 0,
  completedAt: null,
  language: 'en',
  selectedExamLabel: '',
  educationLevel: '',
  targetDate: '',
  dailyStudyMinutes: 180,
  subjects: [],
  preferredStudyMode: 'standard',
  dashboardPreset: 'minimal',
  byocDeferred: true,
  connectDeferred: true,
  focusDeferred: true
};

export function completeOnboarding(state: OnboardingState, now = Date.now()): OnboardingState {
  return { ...state, completed: true, skipped: false, completedAt: now };
}

export function skipOnboarding(state: OnboardingState, now = Date.now()): OnboardingState {
  return { ...state, completed: true, skipped: true, completedAt: now };
}

export function restartOnboarding(state: OnboardingState): OnboardingState {
  return { ...state, completed: false, skipped: false, currentStep: 0, completedAt: null };
}
