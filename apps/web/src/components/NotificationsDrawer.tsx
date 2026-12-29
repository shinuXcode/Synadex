import { lazy, Suspense, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Bell, Check, Clock, Trash2 } from 'lucide-react';
import { NOTIFICATION_CATEGORY_LABELS } from '@synadex/core';
import type { NotificationCategory } from '@synadex/shared';
import { AnimatedTabs, Badge, Button, Card, Dialog, Input, Select, StateEmpty, StateLoading } from '@synadex/ui';
import { useAppStore } from '../store';

const LazyAdminNotificationsPanel = lazy(() =>
  import('./AdminNotificationsPanel').then((m) => ({ default: m.AdminNotificationsPanel }))
);

export function NotificationsDrawer() {
  const open = useAppStore((s) => s.notificationsOpen);
  const setOpen = useAppStore((s) => s.setNotificationsOpen);
  const notifications = useAppStore((s) => s.notifications);
  const addNotification = useAppStore((s) => s.addNotification);
  const markRead = useAppStore((s) => s.markNotificationRead);
  const snooze = useAppStore((s) => s.snoozeNotification);
  const deleteNotification = useAppStore((s) => s.deleteNotification);
  const notifyToast = useAppStore((s) => s.notifyToast);

  const [tab, setTab] = useState<'reminders' | 'updates' | 'admin'>('reminders');
  const [category, setCategory] = useState<NotificationCategory>('backup');
  const [title, setTitle] = useState('');
  const [listRef] = useAutoAnimate<HTMLDivElement>();

  const handleCreate = async () => {
    const clean = title.trim();
    if (!clean) return;
    const res = await addNotification(category, clean, 'Created locally from Notification Center.');
    if (res.delivered) {
      setTitle('');
      notifyToast('Reminder saved locally.', 'success');
    } else {
      notifyToast(`Not delivered: ${res.reason}`, 'error');
    }
  };

  return (
    <Dialog open={open} title="Notification Center" onClose={() => setOpen(false)} maxWidth={620}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <AnimatedTabs
          layoutGroup="notif-tabs"
          ariaLabel="Notification center views"
          active={tab}
          onChange={setTab}
          items={[
            { id: 'reminders', label: 'Reminders', count: notifications.filter((n) => !n.read_at).length },
            { id: 'updates', label: 'Updates & Alerts' },
            { id: 'admin', label: 'Admin Push' }
          ]}
        />

        {tab === 'reminders' && (
          <>
            <Card padding={14}>
              <div style={{ fontSize: '0.8125rem', fontWeight: 600, marginBottom: 8 }}>
                Add Local Reminder (respects Quiet Hours, DND &amp; Frequency Caps)
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Select
                  aria-label="Notification category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                >
                  {(Object.keys(NOTIFICATION_CATEGORY_LABELS) as NotificationCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {NOTIFICATION_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </Select>
                <Input
                  aria-label="Reminder title"
                  placeholder="Reminder title…"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{ flex: 1, minWidth: 160 }}
                />
                <Button variant="primary" onClick={() => void handleCreate()}>
                  <Bell size={15} strokeWidth={1.75} /> Add
                </Button>
              </div>
            </Card>

            {notifications.length === 0 ? (
              <StateEmpty
                title="No active reminders"
                description="Local reminders appear here and persist offline. Quiet hours and DND settings are configurable in Settings → Notifications."
              />
            ) : (
              <div ref={listRef} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {notifications.map((n) => (
                  <Card key={n.id} padding={12}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{n.title}</span>
                          <Badge tone={n.read_at ? 'neutral' : 'accent'}>
                            {NOTIFICATION_CATEGORY_LABELS[n.category]}
                          </Badge>
                          {n.snoozed_until && n.snoozed_until > Date.now() && (
                            <Badge tone="warning">Snoozed</Badge>
                          )}
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
                          {n.body}
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {!n.read_at && (
                          <Button size="sm" variant="ghost" aria-label="Mark read" onClick={() => void markRead(n.id)}>
                            <Check size={15} strokeWidth={1.75} />
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" aria-label="Snooze 30 minutes" onClick={() => void snooze(n.id, 30)}>
                          <Clock size={15} strokeWidth={1.75} />
                        </Button>
                        <Button size="sm" variant="ghost" aria-label="Delete notification" onClick={() => void deleteNotification(n.id)}>
                          <Trash2 size={15} strokeWidth={1.75} />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'updates' && (
          <Suspense fallback={<StateLoading label="Loading Updates & Alerts…" />}>
            <LazyAdminNotificationsPanel mode="feed" />
          </Suspense>
        )}

        {tab === 'admin' && (
          <Suspense fallback={<StateLoading label="Loading Admin Push Console…" />}>
            <LazyAdminNotificationsPanel mode="admin" />
          </Suspense>
        )}
      </div>
    </Dialog>
  );
}
