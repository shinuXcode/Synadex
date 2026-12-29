import { MANUAL_SECTIONS } from '@synadex/shared';
import { MODULE_MANIFESTS } from './modules';
import { SETTINGS_CATEGORIES } from './settings';

export interface CommandItem {
  id: string;
  group: 'commands' | 'settings' | 'manual' | 'modules';
  title: string;
  subtitle: string;
  keywords: string[];
  actionId: string;
}

export function buildCommandIndex(): CommandItem[] {
  const commands: CommandItem[] = [
    { id: 'cmd-home', group: 'commands', title: 'Open Overview', subtitle: 'Navigate to Core Workspace', keywords: ['dashboard', 'home'], actionId: 'nav:home' },
    { id: 'cmd-study', group: 'commands', title: 'Open Study Hub', subtitle: 'Workspaces, Exams, Planner, Goals & Dashboard', keywords: ['study', 'exams', 'jee', 'neet', 'planner', 'goals', 'habits', 'workspace'], actionId: 'nav:study' },
    { id: 'cmd-practice', group: 'commands', title: 'Open Practice & CBT', subtitle: 'Question Bank, KaTeX, CBT Mock Engine & Mistakes', keywords: ['questions', 'cbt', 'mock', 'test', 'mistakes', 'import'], actionId: 'nav:practice' },
    { id: 'cmd-mastery', group: 'commands', title: 'Open Mastery & Graph', subtitle: 'FSRS Cards, Formulas, Analytics & 2D Knowledge Graph', keywords: ['fsrs', 'flashcards', 'formulas', 'analytics', 'graph', 'mastery'], actionId: 'nav:mastery' },
    { id: 'cmd-focus', group: 'commands', title: 'Open Focus Shield', subtitle: '10 focus modes, blocking profiles, PIN lock & reflections', keywords: ['focus', 'pomodoro', 'timer', 'pin', 'reflection'], actionId: 'nav:focus' },
    { id: 'cmd-library', group: 'commands', title: 'Open Library & Sync', subtitle: 'Notes, Freehand canvas, Connect, BYOC & ICS calendar', keywords: ['library', 'notes', 'freehand', 'snotee', 'byoc', 'sync', 'ics'], actionId: 'nav:library' },
    { id: 'cmd-assistant', group: 'commands', title: 'Open Logic & AI Lab', subtitle: '10-step Logic Trainer & optional consent-gated AI', keywords: ['ai', 'ollama', 'logic', 'reasoning', 'hints'], actionId: 'nav:assistant' },
    { id: 'cmd-ecosystem', group: 'commands', title: 'Open Discovery & Calendar', subtitle: 'Resource staging queue, expanded packs & exam calendar', keywords: ['discovery', 'resources', 'calendar', 'gate', 'upsc', 'ssc'], actionId: 'nav:ecosystem' },
    { id: 'cmd-advanced', group: 'commands', title: 'Open Advanced Lab', subtitle: 'Simulations, coding tracer, automations, packs & plugins', keywords: ['sim', 'simulation', 'coding', 'automation', 'plugin', 'filter'], actionId: 'nav:advanced' },
    { id: 'cmd-backup', group: 'commands', title: 'Export Backup', subtitle: 'Open Settings → Backup', keywords: ['backup', 'export', 'restore', 'json'], actionId: 'settings:backup' },
    { id: 'cmd-storage', group: 'commands', title: 'Storage & Engine Migration', subtitle: 'Inspect SQLite WASM / Dexie status', keywords: ['sqlite', 'dexie', 'storage', 'migrate'], actionId: 'settings:storage' },
    { id: 'cmd-onboarding', group: 'commands', title: 'Restart Onboarding', subtitle: 'Replay the 12-step setup flow', keywords: ['tour', 'welcome', 'setup'], actionId: 'action:onboarding' },
    { id: 'cmd-manual', group: 'commands', title: 'Open Offline User Manual', subtitle: 'Browse all 20 guide sections', keywords: ['help', 'docs', 'manual'], actionId: 'nav:manual' },
    { id: 'cmd-about', group: 'commands', title: 'About Synadex & Diagnostics', subtitle: 'Version, MIT license, notices, export diagnostics', keywords: ['about', 'license', 'diagnostics'], actionId: 'nav:about' },
    { id: 'cmd-theme', group: 'commands', title: 'Toggle Dark / Light Theme', subtitle: 'Switch visual appearance instantly', keywords: ['theme', 'dark', 'light'], actionId: 'action:toggle-theme' },
    { id: 'cmd-notif', group: 'commands', title: 'Open Notifications', subtitle: 'Review local reminders and quiet hours', keywords: ['alerts', 'dnd', 'notifications'], actionId: 'action:notifications' }
  ];

  const settingsItems: CommandItem[] = SETTINGS_CATEGORIES.map((c) => ({
    id: `set-${c.id}`,
    group: 'settings',
    title: `Settings: ${c.label}`,
    subtitle: `${c.description} (${c.implementedInPhase})`,
    keywords: c.keywords,
    actionId: `settings:${c.id}`
  }));

  const manualItems: CommandItem[] = MANUAL_SECTIONS.map((m) => ({
    id: `man-${m.id}`,
    group: 'manual',
    title: `Manual: ${m.title}`,
    subtitle: m.summary,
    keywords: m.keywords,
    actionId: `manual:${m.id}`
  }));

  const moduleItems: CommandItem[] = MODULE_MANIFESTS.map((m) => ({
    id: `mod-${m.id}`,
    group: 'modules',
    title: `Module: ${m.name}`,
    subtitle: `${m.implemented ? 'Active' : `Planned (${m.phase})`} — ${m.description}`,
    keywords: [m.category, m.phase.toLowerCase()],
    actionId: m.implemented ? `module:${m.id}` : `module-planned:${m.id}`
  }));

  return [...commands, ...settingsItems, ...manualItems, ...moduleItems];
}

export function searchCommandIndex(items: CommandItem[], query: string, limit = 30): CommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice(0, limit);
  const scored: Array<{ item: CommandItem; score: number }> = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    const sub = item.subtitle.toLowerCase();
    let score = 0;
    if (title.startsWith(q)) score += 10;
    else if (title.includes(q)) score += 6;
    if (item.keywords.some((k) => k.toLowerCase().includes(q))) score += 4;
    if (sub.includes(q)) score += 2;
    if (score > 0) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}
