import type { Locale, NotificationCategory, TextScale, ThemeMode } from '@synadex/shared';

export interface SynadexSettings {
  locale: Locale;
  theme: ThemeMode;
  textScale: TextScale;
  highContrast: boolean;
  reducedMotion: boolean;
  lowResourceMode: boolean;
  batterySaver: boolean;
  dataSaver: boolean;
  lowStorageMode: boolean;
  disable3D: boolean;
  leftHandedStylus: boolean;
  showAdvancedSettings: boolean;
  defaultStudyMode: 'standard' | 'focus' | 'revision';
  dailyStudyGoalMinutes: number;
  dashboardShowAdvanced: boolean;
  notificationsEnabled: boolean;
  dndEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  dailyDigestEnabled: boolean;
  maxNotificationsPerHour: number;
  disabledNotificationCategories: NotificationCategory[];
  optInDiagnostics: boolean;
  backupReminderDays: number;
  developerMode: boolean;
}

export const DEFAULT_SETTINGS: SynadexSettings = {
  locale: 'en',
  theme: 'dark',
  textScale: 100,
  highContrast: false,
  reducedMotion: false,
  lowResourceMode: false,
  batterySaver: false,
  dataSaver: false,
  lowStorageMode: false,
  disable3D: false,
  leftHandedStylus: false,
  showAdvancedSettings: false,
  defaultStudyMode: 'standard',
  dailyStudyGoalMinutes: 180,
  dashboardShowAdvanced: false,
  notificationsEnabled: true,
  dndEnabled: false,
  quietHoursStart: '23:00',
  quietHoursEnd: '07:00',
  dailyDigestEnabled: true,
  maxNotificationsPerHour: 6,
  disabledNotificationCategories: [],
  optInDiagnostics: false,
  backupReminderDays: 7,
  developerMode: false
};

export interface SettingsCategoryMeta {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  advancedOnly?: boolean;
  implementedInPhase: string;
}

/** All 18 Settings categories required by SYNADEX_MASTER.md §32. */
export const SETTINGS_CATEGORIES: SettingsCategoryMeta[] = [
  { id: 'general', label: 'General', description: 'Language, defaults, and onboarding controls.', keywords: ['language', 'hindi', 'hinglish', 'onboarding', 'reset'], implementedInPhase: 'Phase 1' },
  { id: 'appearance', label: 'Appearance', description: 'Dark, light, system, and high-contrast themes.', keywords: ['theme', 'dark', 'light', 'color', 'contrast'], implementedInPhase: 'Phase 1' },
  { id: 'accessibility', label: 'Accessibility', description: 'Text scaling, reduced motion, and left-handed stylus layout.', keywords: ['a11y', 'font', 'motion', 'stylus', 'left-handed'], implementedInPhase: 'Phase 1' },
  { id: 'examination', label: 'Examination', description: 'Exam templates and custom marking defaults.', keywords: ['exam', 'jee', 'neet', 'cbse', 'marking'], implementedInPhase: 'Phase 2' },
  { id: 'study-preferences', label: 'Study Preferences', description: 'Daily study targets and preferred mode.', keywords: ['goal', 'hours', 'mode', 'study'], implementedInPhase: 'Phase 1' },
  { id: 'dashboard', label: 'Dashboard', description: 'Layout density and advanced metrics visibility.', keywords: ['widget', 'dashboard', 'metrics'], implementedInPhase: 'Phase 2' },
  { id: 'focus-shield', label: 'Focus Shield', description: 'Profiles, recovery options, and OS capability disclosure.', keywords: ['focus', 'pomodoro', 'block', 'shield'], implementedInPhase: 'Phase 5' },
  { id: 'notifications', label: 'Notifications', description: 'Quiet hours, frequency caps, DND, and per-type toggles.', keywords: ['alerts', 'quiet', 'dnd', 'digest', 'snooze'], implementedInPhase: 'Phase 1' },
  { id: 'ai', label: 'AI Assistant', description: 'Optional local/BYOK AI providers and consent rules.', keywords: ['ai', 'ollama', 'webllm', 'key'], implementedInPhase: 'Phase 7' },
  { id: 'integrations', label: 'Integrations', description: 'Synadex Connect and optional Snotee bridge.', keywords: ['snotee', 'connect', 'calendar'], implementedInPhase: 'Phase 6' },
  { id: 'byoc', label: 'BYOC', description: 'Bring Your Own Cloud storage and sync preferences.', keywords: ['cloud', 'webdav', 'drive', 'dropbox', 'sync'], implementedInPhase: 'Phase 6' },
  { id: 'storage', label: 'Storage', description: 'Active storage engine, quota, persistence, and engine migration.', keywords: ['sqlite', 'dexie', 'opfs', 'quota', 'migrate'], implementedInPhase: 'Phase 1' },
  { id: 'backup', label: 'Backup', description: 'Verified export, optional AES-GCM encryption, and Restore Preview.', keywords: ['export', 'import', 'restore', 'encrypt', 'sha256'], implementedInPhase: 'Phase 1' },
  { id: 'privacy', label: 'Privacy', description: 'Zero telemetry stance, diagnostics consent, and full local wipe.', keywords: ['delete', 'wipe', 'telemetry', 'privacy'], implementedInPhase: 'Phase 1' },
  { id: 'performance', label: 'Performance', description: 'Low-Resource, Battery Saver, Data Saver, Low-Storage, and 3D disable.', keywords: ['ram', 'battery', 'data', '3d', 'speed', 'modules'], implementedInPhase: 'Phase 1' },
  { id: 'advanced', label: 'Advanced', description: 'Module registry toggles and developer diagnostics.', keywords: ['modules', 'developer', 'flags'], advancedOnly: true, implementedInPhase: 'Phase 1' },
  { id: 'about', label: 'About', description: 'Version, MIT license, third-party notices, and diagnostics.', keywords: ['version', 'license', 'github', 'diagnostics'], implementedInPhase: 'Phase 1' },
  { id: 'help', label: 'Help', description: 'Offline user manual, shortcuts, and troubleshooting.', keywords: ['manual', 'guide', 'shortcut', 'help'], implementedInPhase: 'Phase 1' }
];

export function searchSettingsCategories(query: string): SettingsCategoryMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return SETTINGS_CATEGORIES;
  return SETTINGS_CATEGORIES.filter(
    (c) =>
      c.label.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.keywords.some((k) => k.toLowerCase().includes(q))
  );
}
