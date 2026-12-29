import type { PlatformId, PlatformSupportLevel } from '@synadex/shared';

export type ModuleCategory = 'core' | 'study' | 'practice' | 'focus' | 'integration' | 'advanced';

export interface ModuleManifest {
  id: string;
  name: string;
  description: string;
  category: ModuleCategory;
  version: string;
  phase: string;
  required: boolean;
  dependencies: string[];
  defaultEnabled: boolean;
  implemented: boolean;
  estimatedMemoryTier: 'low' | 'medium' | 'high';
  platformSupport: Record<PlatformId, PlatformSupportLevel>;
}

const ALL_FULL: Record<PlatformId, PlatformSupportLevel> = {
  web: 'full',
  android: 'full',
  windows: 'full',
  macos: 'full',
  linux: 'full',
  ios: 'full'
};

export const MODULE_MANIFESTS: ModuleManifest[] = [
  { id: 'core', name: 'Core Engine', description: 'Local database (SQLite OPFS worker + Dexie fallback), module registry, and shell.', category: 'core', version: '1.0.0', phase: 'Phase 1', required: true, dependencies: [], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'design-system', name: 'Design System', description: 'Graphite & Paper tokens, adaptive layouts, and WCAG 2.2 AA components.', category: 'core', version: '1.0.0', phase: 'Phase 1', required: true, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'settings', name: 'Settings Center', description: '18 searchable preference categories with progressive disclosure.', category: 'core', version: '1.0.0', phase: 'Phase 1', required: true, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'onboarding', name: 'Onboarding & Tours', description: '12-step skippable first-time setup and guided help.', category: 'core', version: '1.0.0', phase: 'Phase 1', required: true, dependencies: ['core', 'settings'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'help-manual', name: 'About & User Manual', description: 'Offline searchable 20-topic manual, licenses, and diagnostics.', category: 'core', version: '1.0.0', phase: 'Phase 1', required: true, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'dashboard', name: 'Customizable Dashboard', description: 'Reorderable real-data widgets, presets, and formula tooltips.', category: 'study', version: '1.0.0', phase: 'Phase 2', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'medium', platformSupport: ALL_FULL },
  { id: 'exam-engine', name: 'Exam Engine', description: 'Schema-driven starter exam packs and 10-field custom builder.', category: 'study', version: '1.0.0', phase: 'Phase 2', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'study-planner', name: 'Study Planner', description: 'Tasks, recurring rules, approval-based rescheduling, goals, and habits.', category: 'study', version: '1.0.0', phase: 'Phase 2', required: false, dependencies: ['core', 'exam-engine'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'workspace', name: 'Personal Workspaces', description: 'Isolated contexts for JEE, School, Coding, Revision, or Exam.', category: 'study', version: '1.0.0', phase: 'Phase 2', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'question-bank', name: 'Question Bank', description: '14 question types, KaTeX math, source/license attribution, and bulk import.', category: 'practice', version: '1.0.0', phase: 'Phase 3', required: false, dependencies: ['core', 'exam-engine'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'medium', platformSupport: ALL_FULL },
  { id: 'mock-tests', name: 'Mock Test Engine', description: 'CBT mocks, JEE rules, crash recovery, mistakes, and 18 metrics.', category: 'practice', version: '1.0.0', phase: 'Phase 3', required: false, dependencies: ['question-bank'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'medium', platformSupport: ALL_FULL },
  { id: 'revision', name: 'Revision & Flashcards', description: 'ts-fsrs spaced repetition, decks, formulas, and unit checks.', category: 'practice', version: '1.0.0', phase: 'Phase 4', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'analytics', name: 'Learning Analytics', description: '17 documented metrics, SVG charts, and accessible data tables.', category: 'study', version: '1.0.0', phase: 'Phase 4', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'medium', platformSupport: ALL_FULL },
  { id: 'knowledge-graph', name: 'Knowledge Graph', description: 'Interactive 2D Cytoscape mastery graph (3D gated on capable GPUs).', category: 'study', version: '1.0.0', phase: 'Phase 4', required: false, dependencies: ['exam-engine', 'analytics'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'high', platformSupport: ALL_FULL },
  { id: 'focus-shield', name: 'Focus Shield', description: '10 focus modes, profiles, PBKDF2 PIN lock, and honest web limits.', category: 'focus', version: '1.0.0', phase: 'Phase 5', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: { web: 'partial', android: 'full', windows: 'partial', macos: 'partial', linux: 'partial', ios: 'partial' } },
  { id: 'notes', name: 'Study Library & Notes', description: 'Hash-checked library, Markdown+KaTeX, perfect-freehand canvas, and ICS.', category: 'study', version: '1.0.0', phase: 'Phase 6', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'high', platformSupport: ALL_FULL },
  { id: 'integrations', name: 'Synadex Connect', description: 'Consent-first integration hub (optional Snotee bridge — zero invented APIs).', category: 'integration', version: '1.0.0', phase: 'Phase 6', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: { web: 'partial', android: 'full', windows: 'partial', macos: 'partial', linux: 'partial', ios: 'partial' } },
  { id: 'byoc-sync', name: 'BYOC Sync', description: 'Local folder / WebDAV config UI and explicit conflict log.', category: 'integration', version: '1.0.0', phase: 'Phase 6', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: { web: 'partial', android: 'full', windows: 'full', macos: 'full', linux: 'full', ios: 'partial' } },
  { id: 'ai-assistant', name: 'AI & Logic Mode', description: 'Offline structured hints, consent-gated Ollama/API, 10-step Logic Trainer.', category: 'advanced', version: '1.0.0', phase: 'Phase 7', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'high', platformSupport: { web: 'partial', android: 'partial', windows: 'full', macos: 'full', linux: 'full', ios: 'partial' } },
  { id: 'resource-discovery', name: 'Discovery & Calendar', description: '5 permission modes, approval staging queue, expanded packs, exam calendar.', category: 'advanced', version: '1.0.0', phase: 'Phase 8', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: { web: 'partial', android: 'full', windows: 'full', macos: 'full', linux: 'full', ios: 'full' } },
  { id: 'automation', name: 'Personal Automation', description: 'WHEN → IF → THEN builder, dry-run, kill switch, sims, coding tracer, packs.', category: 'advanced', version: '1.0.0', phase: 'Phase 9', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL },
  { id: 'plugins', name: 'Plugin System', description: 'Manifest & permission-gated plugin registry and filter-list parser.', category: 'advanced', version: '1.0.0', phase: 'Phase 9', required: false, dependencies: ['core'], defaultEnabled: true, implemented: true, estimatedMemoryTier: 'low', platformSupport: ALL_FULL }
];

export function getDefaultModuleStates(): Record<string, boolean> {
  const states: Record<string, boolean> = {};
  for (const mod of MODULE_MANIFESTS) {
    states[mod.id] = mod.required ? true : mod.defaultEnabled;
  }
  return states;
}

export function canToggleModule(
  moduleId: string,
  nextEnabled: boolean,
  currentStates: Record<string, boolean>
): { ok: boolean; reason?: string } {
  const manifest = MODULE_MANIFESTS.find((m) => m.id === moduleId);
  if (!manifest) return { ok: false, reason: 'Unknown module.' };
  if (manifest.required && !nextEnabled) {
    return { ok: false, reason: `${manifest.name} is required and cannot be disabled.` };
  }
  if (nextEnabled) {
    for (const dep of manifest.dependencies) {
      if (currentStates[dep] === false) {
        const depMod = MODULE_MANIFESTS.find((m) => m.id === dep);
        return { ok: false, reason: `Requires "${depMod?.name ?? dep}" to be enabled first.` };
      }
    }
  } else {
    const dependent = MODULE_MANIFESTS.find(
      (m) => m.id !== moduleId && currentStates[m.id] && m.dependencies.includes(moduleId)
    );
    if (dependent) {
      return { ok: false, reason: `Cannot disable while "${dependent.name}" is enabled.` };
    }
  }
  return { ok: true };
}
