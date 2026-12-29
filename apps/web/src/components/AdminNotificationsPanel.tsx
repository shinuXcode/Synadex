import { useRef, useState } from 'react';
import { BellRing, CheckCheck, Clock, Download, Lock, RefreshCw, Send, Trash2, Unlock, Upload } from 'lucide-react';
import {
  buildDailyDigest,
  createAnnouncementFeed,
  createBroadcastItem,
  fetchRemoteAnnouncements,
  hashAdminPasscode,
  verifyAdminPasscode,
  verifyAnnouncementFeed,
  type AdminAuthConfig,
  type AdminBroadcast,
  type BroadcastCategory,
  type BroadcastPriority
} from '@synadex/core/admin';
import { sharedJobQueue } from '@synadex/core/job-queue';
import { Badge, Button, Card, HoldToConfirmButton, Input, Select, StateEmpty, StateError, StateSuccess } from '@synadex/ui';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

const CAT_LABELS: Record<BroadcastCategory, string> = {
  update: 'App Update',
  exam: 'Exam Alert',
  announcement: 'Announcement',
  maintenance: 'Maintenance',
  tip: 'Study Tip'
};

export function AdminNotificationsPanel({ mode }: { mode: 'feed' | 'admin' }) {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const addNotification = useAppStore((s) => s.addNotification);

  const broadcastsCol = useEntityCollection<AdminBroadcast>('admin_broadcasts', false);
  const adminCfgCol = useEntityCollection<AdminAuthConfig>('admin_auth_config', false);

  const cfg: AdminAuthConfig = adminCfgCol.items[0]?.data ?? {
    pinHashHex: '',
    saltHex: '',
    feedUrls: [],
    publisher: 'Synadex Admin'
  };

  // Admin auth (PBKDF2 hashed local passcode — zero hardcoded password!)
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Compose state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<BroadcastCategory>('update');
  const [priority, setPriority] = useState<BroadcastPriority>('normal');
  const [targetExam, setTargetExam] = useState('all');
  const [version, setVersion] = useState('');
  const [actionUrl, setActionUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [signPass, setSignPass] = useState('');
  const [feedUrlDraft, setFeedUrlDraft] = useState(cfg.feedUrls.join('\n'));
  const [syncing, setSyncing] = useState(false);
  const [digestOnly, setDigestOnly] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const items = broadcastsCol.items.map((r) => r.data);
  const visibleFeed = buildDailyDigest(items, 'all');
  const displayedFeed = digestOnly ? visibleFeed.slice(0, 5) : visibleFeed;

  const handleSetOrUnlockPin = async () => {
    setAuthError(null);
    if (!cfg.pinHashHex) {
      if (newPin.trim().length < 4) {
        setAuthError('Choose an Admin PIN / passcode of at least 4 characters.');
        return;
      }
      const hashed = await hashAdminPasscode(newPin.trim());
      await adminCfgCol.upsert({ ...cfg, ...hashed }, 'main-admin');
      setNewPin('');
      setUnlocked(true);
      notifyToast('Admin passcode set (PBKDF2-SHA256) and unlocked.', 'success');
      return;
    }
    const ok = await verifyAdminPasscode(pinInput.trim(), cfg.pinHashHex, cfg.saltHex);
    if (!ok) {
      setAuthError('Incorrect Admin passcode.');
      return;
    }
    setPinInput('');
    setUnlocked(true);
  };

  const handlePushBroadcast = async () => {
    setStatusMsg(null);
    const created = createBroadcastItem({
      title,
      body,
      category,
      priority,
      targetExam,
      version,
      actionUrl,
      expiresAt
    });
    if (!created.ok) {
      setStatusMsg({ ok: false, text: created.error });
      return;
    }
    await broadcastsCol.upsert(created.item, created.item.id);
    // Deliver urgent/important broadcasts immediately into the local Notifications center too
    await addNotification(
      category === 'exam' ? 'exam' : category === 'update' ? 'resource' : 'study',
      `[${CAT_LABELS[category]}] ${created.item.title}`,
      created.item.body
    );
    setTitle('');
    setBody('');
    setVersion('');
    setActionUrl('');
    setExpiresAt('');
    setStatusMsg({ ok: true, text: `Published "${created.item.title}" to Updates & Alerts.` });
  };

  const handleExportFeed = async () => {
    const bundle = await createAnnouncementFeed(items, cfg.publisher || 'Synadex Admin', signPass);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'announcements.json';
    a.click();
    URL.revokeObjectURL(url);
    setSignPass('');
    notifyToast(bundle.signed ? 'Exported HMAC-signed announcements.json.' : 'Exported SHA-256 announcements.json.', 'success');
  };

  const handleImportFeedText = async (raw: string) => {
    const res = await verifyAnnouncementFeed(raw, signPass);
    if (!res.ok) {
      setStatusMsg({ ok: false, text: res.error });
      return;
    }
    let added = 0;
    for (const item of res.bundle.items) {
      await broadcastsCol.upsert({ ...item, read: false, dismissed: false }, item.id);
      added++;
    }
    setStatusMsg({ ok: true, text: `Imported ${added} verified announcement(s)${res.signatureVerified ? ' (HMAC verified)' : ''}.` });
  };

  const handleCheckRemoteFeed = async () => {
    const urls = (feedUrlDraft || cfg.feedUrls.join('\n'))
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (urls.length === 0) {
      setStatusMsg({ ok: false, text: 'Configure at least one HTTPS feed URL first (Admin Push tab).' });
      return;
    }
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await sharedJobQueue.enqueue('Fetch remote announcements', async () =>
        fetchRemoteAnnouncements(urls, { passphrase: signPass || undefined, bypassCache: true })
      );
      if (!res.ok) {
        setStatusMsg({ ok: false, text: res.error });
      } else {
        for (const item of res.bundle.items) {
          await broadcastsCol.upsert({ ...item, read: false, dismissed: false }, item.id);
        }
        await adminCfgCol.upsert({ ...cfg, feedUrls: urls, lastCheckedAt: new Date().toISOString() }, 'main-admin');
        setStatusMsg({ ok: true, text: `Synced ${res.bundle.items.length} announcement(s) from ${res.sourceUrl}.` });
      }
    } catch (err) {
      setStatusMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setSyncing(false);
    }
  };

  if (mode === 'feed') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <Badge tone="accent">{visibleFeed.filter((x) => !x.read).length} unread</Badge>
            <Button size="sm" variant={digestOnly ? 'primary' : 'ghost'} onClick={() => setDigestOnly((d) => !d)}>
              {digestOnly ? 'Showing Daily Digest (Top 5)' : 'Daily Digest View'}
            </Button>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Button size="sm" disabled={syncing} onClick={() => void handleCheckRemoteFeed()}>
              <RefreshCw size={14} strokeWidth={1.75} className={syncing ? 'sx-spin' : undefined} />
              {syncing ? 'Checking…' : 'Check Updates'}
            </Button>
            {visibleFeed.some((x) => !x.read) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  void Promise.all(visibleFeed.filter((x) => !x.read).map((x) => broadcastsCol.upsert({ ...x, read: true }, x.id)));
                }}
              >
                <CheckCheck size={14} strokeWidth={1.75} /> Mark All Read
              </Button>
            )}
          </div>
        </div>

        {statusMsg && (statusMsg.ok ? <StateSuccess message={statusMsg.text} onDismiss={() => setStatusMsg(null)} /> : <StateError title="Feed Notice" detail={statusMsg.text} />)}

        {displayedFeed.length === 0 ? (
          <StateEmpty
            title="No updates or announcements yet"
            description="Push announcements in Admin Push, import an announcements.json file, or configure a static HTTPS feed URL (GitHub Pages / Vercel / Gist) with zero backend cost."
          />
        ) : (
          displayedFeed.map((b) => (
            <Card key={b.id} padding={12}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.88rem' }}>{b.title}</strong>
                    <Badge tone={b.priority === 'urgent' ? 'danger' : b.priority === 'important' ? 'warning' : 'neutral'}>
                      {b.priority}
                    </Badge>
                    <Badge tone={b.read ? 'neutral' : 'accent'}>{CAT_LABELS[b.category]}</Badge>
                    {b.version && <Badge tone="info">v{b.version}</Badge>}
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '0.81rem', color: 'var(--sx-text-secondary)' }}>{b.body}</p>
                  {b.actionUrl && (
                    <a href={b.actionUrl} target="_blank" rel="noreferrer noopener" style={{ fontSize: '0.78rem', color: 'var(--sx-accent-primary)' }}>
                      Open link ↗
                    </a>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {!b.read && (
                    <Button size="sm" variant="ghost" aria-label="Mark update read" onClick={() => void broadcastsCol.upsert({ ...b, read: true }, b.id)}>
                      <CheckCheck size={14} strokeWidth={1.75} />
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" aria-label="Snooze 1 hour" onClick={() => void broadcastsCol.upsert({ ...b, snoozedUntil: Date.now() + 3_600_000 }, b.id)}>
                    <Clock size={14} strokeWidth={1.75} />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Dismiss announcement" onClick={() => void broadcastsCol.upsert({ ...b, dismissed: true }, b.id)}>
                    <Trash2 size={14} strokeWidth={1.75} />
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    );
  }

  // ==================== ADMIN PUSH CONSOLE ====================
  if (!unlocked) {
    return (
      <Card padding={16}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <Lock size={16} strokeWidth={1.75} />
            {cfg.pinHashHex ? 'Unlock Admin Notification Console' : 'First-Time Admin Passcode Setup'}
          </div>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
            Stored locally as a PBKDF2-SHA256 hash (100,000 iterations) — zero hardcoded passwords, zero cloud accounts.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {cfg.pinHashHex ? (
              <Input aria-label="Admin passcode" type="password" placeholder="Enter Admin passcode" value={pinInput} onChange={(e) => setPinInput(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
            ) : (
              <Input aria-label="New admin passcode" type="password" placeholder="Create Admin passcode (4+ chars)" value={newPin} onChange={(e) => setNewPin(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
            )}
            <Button variant="primary" onClick={() => void handleSetOrUnlockPin()}>
              <Unlock size={14} strokeWidth={1.75} /> {cfg.pinHashHex ? 'Unlock' : 'Set & Unlock'}
            </Button>
          </div>
          {authError && <StateError title="Admin Access" detail={authError} />}
        </div>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card padding={14}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <BellRing size={15} strokeWidth={1.75} /> Push Update / Announcement
          </strong>
          <Button size="sm" variant="ghost" onClick={() => setUnlocked(false)}>
            <Lock size={13} strokeWidth={1.75} /> Lock
          </Button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 8 }}>
          <Select aria-label="Broadcast category" value={category} onChange={(e) => setCategory(e.target.value as BroadcastCategory)}>
            {(Object.keys(CAT_LABELS) as BroadcastCategory[]).map((k) => (
              <option key={k} value={k}>{CAT_LABELS[k]}</option>
            ))}
          </Select>
          <Select aria-label="Broadcast priority" value={priority} onChange={(e) => setPriority(e.target.value as BroadcastPriority)}>
            <option value="normal">Normal</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
          </Select>
          <Input aria-label="Target exam" placeholder="Target exam (or all)" value={targetExam} onChange={(e) => setTargetExam(e.target.value)} />
          <Input aria-label="App version" placeholder="Version (optional)" value={version} onChange={(e) => setVersion(e.target.value)} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Input aria-label="Broadcast title" placeholder="Announcement / update headline…" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea
            aria-label="Broadcast message"
            rows={3}
            placeholder="Write update notes, exam alert, or announcement details…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="sx-input"
            style={{ padding: 10, fontSize: '0.84rem', width: '100%' }}
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
            <Input aria-label="Action URL" placeholder="https://… (optional link)" value={actionUrl} onChange={(e) => setActionUrl(e.target.value)} />
            <Input aria-label="Expiry date" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="primary" size="sm" onClick={() => void handlePushBroadcast()}>
              <Send size={14} strokeWidth={1.75} /> Push Notification
            </Button>
            <Input aria-label="Optional feed signing passphrase" type="password" placeholder="HMAC key (optional)" value={signPass} onChange={(e) => setSignPass(e.target.value)} style={{ maxWidth: 190 }} autoComplete="off" />
            <Button size="sm" onClick={() => void handleExportFeed()}>
              <Download size={14} strokeWidth={1.75} /> Export announcements.json
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void f.text().then((txt) => void handleImportFeedText(txt));
              }}
            />
            <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
              <Upload size={14} strokeWidth={1.75} /> Import Feed
            </Button>
          </div>
        </div>
        {statusMsg && (
          <div style={{ marginTop: 10 }}>
            {statusMsg.ok ? <StateSuccess message={statusMsg.text} onDismiss={() => setStatusMsg(null)} /> : <StateError title="Publish Error" detail={statusMsg.text} />}
          </div>
        )}
      </Card>

      <Card padding={14}>
        <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBottom: 6 }}>Remote Static Feed URLs (Zero-Cost Broadcast Mirrors)</div>
        <p style={{ margin: '0 0 8px', fontSize: '0.76rem', color: 'var(--sx-text-secondary)' }}>
          Host exported <code>announcements.json</code> on Vercel, GitHub Pages, or Raw Gist. Enter one HTTPS URL per line for automatic Circuit Breaker failover.
        </p>
        <textarea
          aria-label="Remote announcement feed URLs"
          rows={2}
          className="sx-input sx-mono"
          value={feedUrlDraft}
          onChange={(e) => setFeedUrlDraft(e.target.value)}
          placeholder="https://your-site.vercel.app/announcements.json"
          style={{ padding: 8, fontSize: '0.76rem', width: '100%', marginBottom: 8 }}
        />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            size="sm"
            onClick={() => {
              const urls = feedUrlDraft.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
              void adminCfgCol.upsert({ ...cfg, feedUrls: urls }, 'main-admin');
              notifyToast('Saved announcement mirror URLs.', 'success');
            }}
          >
            Save Mirrors
          </Button>
          <Button size="sm" variant="secondary" disabled={syncing} onClick={() => void handleCheckRemoteFeed()}>
            {syncing ? 'Syncing…' : 'Test Failover Sync'}
          </Button>
          <HoldToConfirmButton
            label="Reset Admin PIN"
            holdMs={1000}
            onConfirm={async () => {
              await adminCfgCol.upsert({ ...cfg, pinHashHex: '', saltHex: '' }, 'main-admin');
              setUnlocked(false);
              notifyToast('Admin passcode cleared.', 'success');
            }}
          />
        </div>
      </Card>
    </div>
  );
}
