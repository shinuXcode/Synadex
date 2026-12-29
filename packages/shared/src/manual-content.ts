import type { ManualSection } from './types';

export const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'getting-started',
    anchor: 'manual:getting-started',
    title: 'Getting Started',
    summary: 'First-launch onboarding, language, workspace setup, and skipping optional steps.',
    phaseAvailable: 'Phase 1',
    keywords: ['welcome', 'onboarding', 'start', 'setup', 'language', 'restart'],
    content: [
      'Synadex runs locally in your browser with zero account registration and zero mandatory cloud services.',
      'First launch presents a 12-step interactive onboarding flow. You can skip any nonessential step immediately and adjust choices later inside Settings.',
      'To replay onboarding without deleting any saved data, open Settings → General → Restart Onboarding.'
    ]
  },
  {
    id: 'dashboard',
    anchor: 'manual:dashboard',
    title: 'Dashboard Customization',
    summary: 'Adding, resizing, reordering widgets, presets, and score formula transparency.',
    phaseAvailable: 'Phase 2 (Planned)',
    keywords: ['widgets', 'layout', 'drag', 'drop', 'preset', 'charts'],
    content: [
      'Customizable dashboard widgets (today plan, countdown, progress, streaks, heatmaps, and formula tooltips) are scheduled for Phase 2.',
      'In Phase 1, the Home overview shows strictly live system state: active storage engine, enabled module counts, offline readiness, and backup actions.'
    ]
  },
  {
    id: 'exam-setup',
    anchor: 'manual:exam-setup',
    title: 'Exam Setup & Custom Builder',
    summary: 'Using verified exam template packs or creating custom examinations.',
    phaseAvailable: 'Phase 2 (Planned)',
    keywords: ['jee', 'neet', 'cbse', 'upsc', 'gate', 'custom', 'syllabus'],
    content: [
      'Synadex uses a reusable schema-driven exam template engine rather than hardcoding around a single examination.',
      'Starter packs (JEE Main, JEE Advanced, NEET UG, CBSE Class 12) and the Custom Examination Builder arrive in Phase 2.'
    ]
  },
  {
    id: 'study-planner',
    anchor: 'manual:study-planner',
    title: 'Intelligent Study Planner',
    summary: 'Daily/weekly/monthly schedules, timetable generator, and approval-based rescheduling.',
    phaseAvailable: 'Phase 2 (Planned)',
    keywords: ['planner', 'timetable', 'backlog', 'schedule', 'tasks', 'reschedule'],
    content: [
      'The Study Planner arrives in Phase 2 and will always propose schedule changes for approval rather than silently overwriting important plans.'
    ]
  },
  {
    id: 'question-practice',
    anchor: 'manual:question-practice',
    title: 'Question Practice & Import',
    summary: '14 question types, metadata attribution, 12 practice modes, and validated bulk import.',
    phaseAvailable: 'Phase 3 (Planned)',
    keywords: ['questions', 'mcq', 'import', 'csv', 'json', 'pyq', 'katex'],
    content: [
      'The Question Bank and Web Worker bulk importer arrive in Phase 3 with mandatory source/license attribution and zero fabricated PYQs.'
    ]
  },
  {
    id: 'mock-tests',
    anchor: 'manual:mock-tests',
    title: 'CBT Mock Tests & Analysis',
    summary: 'Full CBT interface, JEE Main/Advanced marking schemes, crash recovery, and 18 metrics.',
    phaseAvailable: 'Phase 3 (Planned)',
    keywords: ['mock', 'cbt', 'timer', 'palette', 'marking', 'analysis'],
    content: [
      'The CBT Mock Examination Engine with autosave, crash recovery, and 18 exact post-test metrics arrives in Phase 3. Synadex never invents percentile or rank predictions.'
    ]
  },
  {
    id: 'revision',
    anchor: 'manual:revision',
    title: 'Revision & Spaced Repetition (FSRS)',
    summary: 'FSRS scheduling, daily revision queues, and retention tracking.',
    phaseAvailable: 'Phase 4 (Planned)',
    keywords: ['fsrs', 'spaced repetition', 'revision', 'queue', 'retention'],
    content: [
      'Spaced repetition powered by ts-fsrs (MIT) arrives in Phase 4.'
    ]
  },
  {
    id: 'flashcards',
    anchor: 'manual:flashcards',
    title: 'Flashcards',
    summary: 'Decks, cloze/formula/diagram/handwritten cards, and bulk import/export.',
    phaseAvailable: 'Phase 4 (Planned)',
    keywords: ['flashcard', 'deck', 'cloze', 'formula', 'anki'],
    content: [
      'Flashcard creation, decks, tags, and import/export arrive in Phase 4. AI-drafted cards with human review arrive in Phase 7.'
    ]
  },
  {
    id: 'notes',
    anchor: 'manual:notes',
    title: 'Built-in Notes & PDF Annotation',
    summary: 'Local Study Library, offline PDF viewing, Markdown + KaTeX, and freehand ink.',
    phaseAvailable: 'Phase 6 (Planned)',
    keywords: ['notes', 'pdf', 'handwriting', 'stylus', 'library', 'markdown'],
    content: [
      'The full Study Library (PDF.js), Markdown + KaTeX notes, and perfect-freehand ink fallback arrive in Phase 6.'
    ]
  },
  {
    id: 'snotee',
    anchor: 'manual:snotee',
    title: 'Snotee Integration',
    summary: 'Optional, modular external note-taking integration behind a decoupled bridge.',
    phaseAvailable: 'Phase 6 (Blocked: Repo Verification)',
    keywords: ['snotee', 'snote', 'integration', 'connect', 'external notes'],
    content: [
      'Snotee is strictly optional and decoupled. Because the referenced repository URL (shinuXcode/Snote) was not publicly discoverable during Phase 0, no Snotee APIs are assumed or invented.',
      'The built-in notes fallback works independently without Snotee.'
    ]
  },
  {
    id: 'ai-features',
    anchor: 'manual:ai-features',
    title: 'Optional AI Features & Logic Mode',
    summary: 'Local Ollama, optional WebGPU WebLLM, user API keys, and 10-step Logic-Building mode.',
    phaseAvailable: 'Phase 7 (Planned)',
    keywords: ['ai', 'ollama', 'webllm', 'hints', 'logic', 'hinglish'],
    content: [
      'Core Synadex never requires AI or paid API keys. Optional local and user-supplied AI providers with explicit outbound consent arrive in Phase 7.'
    ]
  },
  {
    id: 'focus-shield',
    anchor: 'manual:focus-shield',
    title: 'Focus Shield & Platform Limits',
    summary: 'Focus modes, profiles, app lock recovery, and honest OS capability limits.',
    phaseAvailable: 'Phase 5 (Web Core) / P11A–B (Native)',
    keywords: ['focus', 'pomodoro', 'blocking', 'shorts', 'reels', 'wellbeing'],
    content: [
      'Web browsers cannot block other apps or browser tabs or suppress OS notifications. Phase 5 ships honest Web focus timers, profiles, in-app lock with emergency recovery, and local distraction analytics.',
      'Native OS blocking plugins are deferred to Phase 11A (Desktop) and Phase 11B (Mobile).'
    ]
  },
  {
    id: 'byoc',
    anchor: 'manual:byoc',
    title: 'Bring Your Own Cloud (BYOC)',
    summary: 'Guided setup for Local Folder, WebDAV, Nextcloud, Google Drive, Dropbox, OneDrive.',
    phaseAvailable: 'Phase 6 (Planned)',
    keywords: ['byoc', 'sync', 'webdav', 'nextcloud', 'drive', 'dropbox', 'onedrive'],
    content: [
      'BYOC cloud sync and explicit conflict resolution arrive in Phase 6 without requiring a Synadex account or backend server.'
    ]
  },
  {
    id: 'backup-restore',
    anchor: 'manual:backup-restore',
    title: 'Backup & Restore',
    summary: 'Checksum-verified backups, optional AES-GCM-256 encryption, and Restore Preview.',
    phaseAvailable: 'Phase 1',
    keywords: ['backup', 'restore', 'encrypt', 'sha256', 'aes', 'json', 'export', 'import'],
    content: [
      'Open Settings → Backup to export your complete local database as a SHA-256 verified .synadex-backup.json archive.',
      'Enable optional passphrase encryption to wrap the archive with Web Crypto PBKDF2 + AES-GCM-256. Store your passphrase safely — Synadex never saves or transmits it.',
      'Before restoring, Synadex verifies integrity, displays a Restore Preview comparing record counts, and asks you to choose Merge or Replace before changing any local data.'
    ]
  },
  {
    id: 'offline-mode',
    anchor: 'manual:offline-mode',
    title: 'Offline Mode',
    summary: 'How local-first PWA caching and single-engine storage work without internet.',
    phaseAvailable: 'Phase 1',
    keywords: ['offline', 'pwa', 'service worker', 'opfs', 'sqlite', 'dexie', 'indexeddb'],
    content: [
      'Synadex installs as a Progressive Web App (PWA) and caches its core application shell locally for offline startup.',
      'Your browser locks exactly ONE active storage engine on first launch: SQLite WASM (opfs-sahpool) when supported, or Dexie (IndexedDB) fallback. Synadex never dual-writes to both engines.',
      'If a second tab opens while SQLite WASM holds an OPFS lock, Synadex asks you to switch to the active tab rather than risking concurrent write corruption.'
    ]
  },
  {
    id: 'troubleshooting',
    anchor: 'manual:troubleshooting',
    title: 'Troubleshooting',
    summary: 'Handling tab locks, OPFS recovery, corrupted backups, and exporting diagnostics.',
    phaseAvailable: 'Phase 1',
    keywords: ['error', 'lock', 'recovery', 'corrupt', 'diagnostics', 'help', 'reset'],
    content: [
      'Tab Lock: Close duplicate Synadex tabs so the active tab retains exclusive SQLite WASM OPFS access.',
      'Corrupted Backup: Restores abort safely if SHA-256 verification fails or the encryption passphrase is incorrect.',
      'Diagnostics: Open About → Export Diagnostics to download a sanitized local JSON summary (no personal notes or secrets).'
    ]
  },
  {
    id: 'shortcuts',
    anchor: 'manual:shortcuts',
    title: 'Keyboard Shortcuts',
    summary: 'Global command center and accessible keyboard navigation shortcuts.',
    phaseAvailable: 'Phase 1',
    keywords: ['keyboard', 'ctrl+k', 'cmd+k', 'shortcut', 'escape', 'tab'],
    content: [
      'Ctrl+K (or Cmd+K on macOS): Open the Global Search & Command Center.',
      'Escape: Close active modal, drawer, or command palette.',
      'Arrow Up / Down & Enter: Navigate and execute command palette items.',
      'Tab / Shift+Tab: Move focus across interactive controls with visible focus rings.'
    ]
  },
  {
    id: 'accessibility',
    anchor: 'manual:accessibility',
    title: 'Accessibility',
    summary: 'WCAG 2.2 AA baseline, high contrast, text scale, reduced motion, and left-handed stylus layout.',
    phaseAvailable: 'Phase 1',
    keywords: ['a11y', 'contrast', 'screen reader', 'font size', 'motion', 'left-handed'],
    content: [
      'Open Settings → Accessibility to enable High-Contrast mode, adjust Text Scale (85%–150%), force Reduced Motion, or switch the navigation rail side for left-handed stylus use.',
      'All status badges pair color with text or icons, and touch targets follow a 44×44px minimum on mobile.'
    ]
  },
  {
    id: 'permissions',
    anchor: 'manual:permissions',
    title: 'Permissions & Privacy',
    summary: 'Local ownership, zero silent telemetry, and explicit opt-in permissions.',
    phaseAvailable: 'Phase 1',
    keywords: ['privacy', 'permissions', 'telemetry', 'storage', 'persist'],
    content: [
      'Synadex runs zero mandatory telemetry and sends zero study data to external servers.',
      'The optional Persistent Storage request asks your browser not to evict local study data when disk space runs low. Check status in Settings → Storage.'
    ]
  },
  {
    id: 'data-export',
    anchor: 'manual:data-export',
    title: 'Data Export & Deletion',
    summary: 'Exporting portable JSON backups, deleting individual records, and wiping local data.',
    phaseAvailable: 'Phase 1',
    keywords: ['delete', 'wipe', 'export', 'json', 'remove', 'clear'],
    content: [
      'Export all local data anytime from Settings → Backup.',
      'You can remove individual notification records inside Notifications, or permanently wipe all local data in Settings → Privacy with explicit confirmation.'
    ]
  }
];

export function searchManualSections(query: string): ManualSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return MANUAL_SECTIONS;
  return MANUAL_SECTIONS.filter(
    (s) =>
      s.title.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q) ||
      s.keywords.some((k) => k.toLowerCase().includes(q)) ||
      s.content.some((p) => p.toLowerCase().includes(q))
  );
}
