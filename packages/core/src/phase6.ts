/* ============================================================================
 * PHASE 6 CORE — LIBRARY (12 TYPES), CONNECT (8 STEPS), BYOC (7 PROVIDERS),
 *                OFFLINE SYNC QUEUE & ZERO-SILENT-OVERWRITE CONFLICTS
 * ============================================================================ */

export const LIBRARY_CONTENT_TYPES = [
  'PDF Document',
  'Markdown Note',
  'Formula Sheet',
  'Freehand Sketch',
  'Book Reference',
  'Official Notice',
  'Lecture Slides',
  'Question Set',
  'Flashcard Deck',
  'Audio Note',
  'Video Link',
  'Mind Map'
] as const;
export type LibraryContentType = (typeof LIBRARY_CONTENT_TYPES)[number];

export interface ByocProviderDef {
  id: 'local-folder' | 'webdav' | 'nextcloud' | 'google-drive' | 'dropbox' | 'onedrive' | 'custom';
  label: string;
  authMode: 'fs-access' | 'webdav-basic' | 'oauth-pkce';
  webSupported: string;
  endpointHint: string;
}

export const BYOC_PROVIDERS: ByocProviderDef[] = [
  { id: 'local-folder', label: 'Local Folder (No Cloud)', authMode: 'fs-access', webSupported: 'Chromium File System Access', endpointHint: 'Pick any local folder (e.g. Syncthing / USB / Drive desktop dir)' },
  { id: 'webdav', label: 'WebDAV Server', authMode: 'webdav-basic', webSupported: 'Direct fetch (CORS required)', endpointHint: 'https://server.example/webdav/synadex/' },
  { id: 'nextcloud', label: 'Nextcloud (WebDAV)', authMode: 'webdav-basic', webSupported: 'Direct fetch (CORS required)', endpointHint: 'https://cloud.example/remote.php/dav/files/USER/Synadex/' },
  { id: 'google-drive', label: 'Google Drive', authMode: 'oauth-pkce', webSupported: 'Manual backup export (OAuth client ID required in native P11B)', endpointHint: 'Export encrypted .synadex-backup.json into your Drive folder' },
  { id: 'dropbox', label: 'Dropbox', authMode: 'oauth-pkce', webSupported: 'Manual backup export (OAuth app key required in native P11B)', endpointHint: 'Export encrypted .synadex-backup.json into Dropbox folder' },
  { id: 'onedrive', label: 'OneDrive', authMode: 'oauth-pkce', webSupported: 'Manual backup export (OAuth app ID required in native P11B)', endpointHint: 'Export encrypted .synadex-backup.json into OneDrive folder' },
  { id: 'custom', label: 'Custom User Server', authMode: 'webdav-basic', webSupported: 'Direct HTTPS endpoint (CORS required)', endpointHint: 'https://your-host.example/synadex-sync/' }
];

export const BYOC_SETUP_STEPS = [
  '1. Choose your storage provider (no Synadex account required)',
  '2. Review privacy & zero-silent-upload commitment',
  '3. Enter folder or HTTPS endpoint URL (zero CLI steps)',
  '4. Decide optional AES-GCM-256 backup encryption passphrase',
  '5. Test connectivity / verify local folder handle',
  '6. Choose conflict policy (always ask before overwrite)',
  '7. Confirm & save config locally'
] as const;

export const CONNECT_SETUP_STEPS = [
  '1. Choose whether to pair an external notes app (optional)',
  '2. Verify app protocol / public API availability (Snotee currently unverified)',
  '3. Review exact read/write scopes requested',
  '4. Choose Sync Mode (Manual / On Action / Ask Every Time)',
  '5. Test handshake or fall back cleanly to built-in Markdown + Ink',
  '6. Confirm how conflicts should be handled (never overwrite silently)',
  '7. Review privacy notice (zero telemetry / zero auto-upload)',
  '8. Complete setup (can revoke or disconnect in 1 click anytime)'
] as const;

export const CONNECT_MGMT_CONTROLS = [
  'Pause integration',
  'Resume integration',
  'Switch to built-in notes fallback',
  'Verify link health',
  'Clear cached cursor',
  'Revoke stored tokens',
  'Disable suggestion prompts',
  'Export linked index (JSON)',
  'Disconnect & forget completely'
] as const;

export interface SyncQueueItem {
  id: string;
  entityType: string;
  entityId: string;
  op: 'upsert' | 'delete';
  payloadHash: string;
  updatedAt: number;
  retries: number;
  status: 'queued' | 'synced' | 'conflict' | 'failed';
  lastError?: string;
}

export interface SyncConflictRecord {
  id: string;
  entityKey: string;
  baseHash: string | null;
  localHash: string;
  remoteHash: string;
  localSummary: string;
  remoteSummary: string;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
  resolved: boolean;
  resolution?: 'keep-local' | 'keep-remote' | 'keep-both';
}

/**
 * Detects divergent edits using SHA-256 hashes — NEVER silently overwrites data (REQ-171).
 */
export function detectSyncConflict(input: {
  entityKey: string;
  baseHash: string | null;
  localHash: string;
  remoteHash: string;
  localSummary: string;
  remoteSummary: string;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
}): SyncConflictRecord | null {
  if (input.localHash === input.remoteHash) return null;
  if (input.baseHash && input.localHash === input.baseHash) return null; // Fast-forward from remote
  if (input.baseHash && input.remoteHash === input.baseHash) return null; // Fast-forward from local
  return {
    id: `conflict-${input.entityKey}-${Date.now()}`,
    ...input,
    resolved: false
  };
}

export function resolveSyncConflict(
  conflict: SyncConflictRecord,
  choice: 'keep-local' | 'keep-remote' | 'keep-both'
): { conflict: SyncConflictRecord; outputs: Array<{ key: string; summary: string; hash: string }> } {
  const resolved: SyncConflictRecord = { ...conflict, resolved: true, resolution: choice };
  if (choice === 'keep-local') {
    return {
      conflict: resolved,
      outputs: [{ key: conflict.entityKey, summary: conflict.localSummary, hash: conflict.localHash }]
    };
  }
  if (choice === 'keep-remote') {
    return {
      conflict: resolved,
      outputs: [{ key: conflict.entityKey, summary: conflict.remoteSummary, hash: conflict.remoteHash }]
    };
  }
  return {
    conflict: resolved,
    outputs: [
      { key: conflict.entityKey, summary: conflict.localSummary, hash: conflict.localHash },
      { key: `${conflict.entityKey}__remote-copy`, summary: `[Conflict Copy] ${conflict.remoteSummary}`, hash: conflict.remoteHash }
    ]
  };
}

/** Preserves RRULE recurrence frequency (DAILY / WEEKLY) during ICS round-trip (REQ-063). */
export function exportTasksToIcsWithRecurrence(
  tasks: Array<{ id: string; title: string; subject: string; dueDate: string; estimatedMinutes: number; priority: string; recurring: 'none' | 'daily' | 'weekly' }>
): string {
  const esc = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Synadex//Study Planner//EN'];
  for (const t of tasks) {
    const dt = t.dueDate.replaceAll('-', '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${t.id}@synadex.local`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:${esc(t.title)}`,
      `DESCRIPTION:${esc(`${t.subject} · ${t.estimatedMinutes} min · priority: ${t.priority}`)}`
    );
    if (t.recurring === 'daily') lines.push('RRULE:FREQ=DAILY');
    else if (t.recurring === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function importTasksFromIcsWithRecurrence(icsText: string): Array<{
  title: string;
  subject: string;
  dueDate: string;
  estimatedMinutes: number;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  recurring: 'none' | 'daily' | 'weekly';
}> {
  const out: Array<{
    title: string;
    subject: string;
    dueDate: string;
    estimatedMinutes: number;
    priority: 'low' | 'medium' | 'high';
    completed: boolean;
    recurring: 'none' | 'daily' | 'weekly';
  }> = [];
  const blocks = icsText.split(/BEGIN:VEVENT/i).slice(1);
  for (const b of blocks) {
    const endIdx = b.search(/END:VEVENT/i);
    const body = endIdx >= 0 ? b.slice(0, endIdx) : b;
    const summary = body.match(/SUMMARY:(.+)/i)?.[1]?.trim() ?? '';
    const dtRaw = body.match(/DTSTART[^:]*:(\d{8})/i)?.[1] ?? '';
    if (!summary || dtRaw.length !== 8) continue;
    const rrule = body.match(/RRULE:([^\r\n]+)/i)?.[1]?.toUpperCase() ?? '';
    const recurring: 'none' | 'daily' | 'weekly' = rrule.includes('FREQ=DAILY')
      ? 'daily'
      : rrule.includes('FREQ=WEEKLY')
        ? 'weekly'
        : 'none';
    out.push({
      title: summary.replace(/\\,/g, ',').replace(/\\;/g, ';'),
      subject: 'Imported',
      dueDate: `${dtRaw.slice(0, 4)}-${dtRaw.slice(4, 6)}-${dtRaw.slice(6, 8)}`,
      estimatedMinutes: 45,
      priority: 'medium',
      completed: false,
      recurring
    });
  }
  return out;
}
