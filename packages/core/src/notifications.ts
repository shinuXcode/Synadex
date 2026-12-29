import { generateId, nowMs, type NotificationCategory, type NotificationRecord } from '@synadex/shared';
import type { SynadexSettings } from './settings';

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  study: 'Study Reminders',
  revision: 'Revision Reminders',
  exam: 'Examination Reminders',
  mock_test: 'Mock Test Reminders',
  resource: 'Resource Updates',
  focus: 'Focus Completion',
  break: 'Break Reminders',
  backup: 'Backup Reminders',
  sync: 'Sync Failures',
  integration: 'Integration Suggestions',
  storage: 'Storage Warnings',
  deadline: 'Upcoming Deadlines'
};

function parseMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function isWithinQuietHours(date: Date, startHHMM: string, endHHMM: string): boolean {
  const cur = date.getHours() * 60 + date.getMinutes();
  const start = parseMinutes(startHHMM);
  const end = parseMinutes(endHHMM);
  if (start === end) return false;
  if (start < end) return cur >= start && cur < end;
  // Wraps midnight (e.g. 23:00 -> 07:00)
  return cur >= start || cur < end;
}

export function shouldDeliverNotification(
  category: NotificationCategory,
  settings: SynadexSettings,
  recentInLastHour: number,
  now = new Date()
): { deliver: boolean; reason?: string } {
  if (!settings.notificationsEnabled) return { deliver: false, reason: 'Notifications disabled.' };
  if (settings.dndEnabled) return { deliver: false, reason: 'Do Not Disturb is active.' };
  if (settings.disabledNotificationCategories.includes(category)) {
    return { deliver: false, reason: `Category "${category}" is disabled.` };
  }
  if (isWithinQuietHours(now, settings.quietHoursStart, settings.quietHoursEnd)) {
    return { deliver: false, reason: 'Suppressed during quiet hours.' };
  }
  if (recentInLastHour >= settings.maxNotificationsPerHour) {
    return { deliver: false, reason: 'Hourly frequency cap reached.' };
  }
  return { deliver: true };
}

export function createNotification(
  deviceId: string,
  category: NotificationCategory,
  title: string,
  body: string
): NotificationRecord {
  const ts = nowMs();
  return {
    id: generateId(),
    category,
    title,
    body,
    read_at: null,
    snoozed_until: null,
    dismissed: false,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    revision: 1,
    device_id: deviceId
  };
}
