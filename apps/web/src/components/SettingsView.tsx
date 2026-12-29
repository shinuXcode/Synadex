import { useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Download, HelpCircle, RotateCcw, Settings, ShieldAlert, Trash2, Upload } from 'lucide-react';
import {
  MODULE_MANIFESTS,
  NOTIFICATION_CATEGORY_LABELS,
  searchSettingsCategories,
  type SynadexSettings
} from '@synadex/core';
import {
  LOCALE_LABELS,
  type Locale,
  type NotificationCategory,
  type TextScale,
  type ThemeMode
} from '@synadex/shared';
import type { BackupArchive } from '@synadex/shared';
import type { RestorePreview } from '@synadex/sync';
import { buildRestorePreview } from '@synadex/sync';
import { Badge, Button, Card, Dialog, HoldToConfirmButton, Input, PageIconFrame, Select, StateError, StateSuccess, Switch } from '@synadex/ui';
import { useAppStore } from '../store';

function downloadJson(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return 'Unknown';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SettingRow({
  title,
  description,
  control
}: {
  title: string;
  description: string;
  control: React.ReactNode;
}) {
  return (
    <div className="sx-setting-row">
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 500, fontSize: '0.9rem', color: 'var(--sx-text-primary)' }}>{title}</div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--sx-text-secondary)', marginTop: 2 }}>{description}</div>
      </div>
      <div style={{ flexShrink: 0 }}>{control}</div>
    </div>
  );
}

export function SettingsView() {
  const activeCat = useAppStore((s) => s.settingsCategory);
  const openSettings = useAppStore((s) => s.openSettings);
  const openManual = useAppStore((s) => s.openManual);
  const setRoute = useAppStore((s) => s.setRoute);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const resetSettings = useAppStore((s) => s.resetSettings);
  const replayOnboarding = useAppStore((s) => s.replayOnboarding);
  const moduleStates = useAppStore((s) => s.moduleStates);
  const toggleModule = useAppStore((s) => s.toggleModule);
  const activeEngine = useAppStore((s) => s.activeEngine);
  const adapter = useAppStore((s) => s.adapter);
  const storageEstimate = useAppStore((s) => s.storageEstimate);
  const requestPersistentStorage = useAppStore((s) => s.requestPersistentStorage);
  const exportBackupJson = useAppStore((s) => s.exportBackupJson);
  const parseBackupFile = useAppStore((s) => s.parseBackupFile);
  const applyRestore = useAppStore((s) => s.applyRestore);
  const migrateToEngine = useAppStore((s) => s.migrateToEngine);
  const wipeAllLocalData = useAppStore((s) => s.wipeAllLocalData);
  const notifyToast = useAppStore((s) => s.notifyToast);

  const [query, setQuery] = useState('');
  const [encryptPassphrase, setEncryptPassphrase] = useState('');
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupSuccess, setBackupSuccess] = useState<string | null>(null);
  const [pendingRawFile, setPendingRawFile] = useState<string | null>(null);
  const [decryptPassphrase, setDecryptPassphrase] = useState('');
  const [needsPassphrase, setNeedsPassphrase] = useState(false);
  const [previewArchive, setPreviewArchive] = useState<BackupArchive | null>(null);
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(null);
  const [confirmWipeOpen, setConfirmWipeOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [catNavRef] = useAutoAnimate<HTMLElement>();

  const categories = useMemo(() => {
    const matches = searchSettingsCategories(query);
    if (query.trim() || settings.showAdvancedSettings) return matches;
    return matches.filter((c) => !c.advancedOnly);
  }, [query, settings.showAdvancedSettings]);

  const set = <K extends keyof SynadexSettings>(key: K, val: SynadexSettings[K]) => {
    void updateSettings({ [key]: val });
  };

  const handleExportBackup = async () => {
    setBackupError(null);
    setBackupSuccess(null);
    try {
      const json = await exportBackupJson(encryptPassphrase || undefined);
      const suffix = encryptPassphrase ? 'encrypted' : 'verified';
      downloadJson(`synadex-backup-${suffix}-${new Date().toISOString().slice(0, 10)}.json`, json);
      setBackupSuccess(
        encryptPassphrase
          ? 'Encrypted backup exported (PBKDF2 + AES-GCM-256).'
          : 'Checksum-verified backup exported.'
      );
      setEncryptPassphrase('');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : String(err));
    }
  };

  const attemptParse = async (raw: string, passphrase?: string) => {
    setBackupError(null);
    try {
      const archive = await parseBackupFile(raw, passphrase);
      if (!adapter) return;
      const current = await adapter.exportSnapshot();
      setPreviewArchive(archive);
      setRestorePreview(buildRestorePreview(archive, current, adapter.schemaVersion));
      setNeedsPassphrase(false);
      setDecryptPassphrase('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ENCRYPTED_NEEDS_PASSPHRASE') {
        setPendingRawFile(raw);
        setNeedsPassphrase(true);
      } else {
        setBackupError(msg);
      }
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    await attemptParse(text);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleConfirmRestore = async (mode: 'merge' | 'replace') => {
    if (!previewArchive) return;
    try {
      await applyRestore(previewArchive, mode);
      setPreviewArchive(null);
      setRestorePreview(null);
      setBackupSuccess(`Backup restored cleanly (${mode}).`);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleMigrate = async () => {
    if (!activeEngine) return;
    const target = activeEngine === 'sqlite-wasm' ? 'dexie' : 'sqlite-wasm';
    try {
      await migrateToEngine(target);
    } catch (err) {
      notifyToast(`Migration failed safely (no data switched): ${err instanceof Error ? err.message : String(err)}`, 'error');
    }
  };

  const activeMeta = searchSettingsCategories('').find((c) => c.id === activeCat);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <Settings size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Preferences &amp; Control</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>Settings</h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.9rem' }}>
              18 organized categories with progressive disclosure and sensible defaults.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8125rem', color: 'var(--sx-text-secondary)' }}>
            Advanced options
            <Switch
              label="Show advanced settings"
              checked={settings.showAdvancedSettings}
              onChange={(v) => set('showAdvancedSettings', v)}
            />
          </label>
          <Button size="sm" variant="ghost" onClick={() => openManual('permissions')}>
            <HelpCircle size={15} /> Help
          </Button>
        </div>
      </header>

      <Input
        aria-label="Search settings"
        placeholder="Search settings (theme, language, backup, sqlite, privacy, notifications)…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="sx-settings-layout">
        <nav ref={catNavRef} aria-label="Settings categories" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="sx-nav-btn"
              aria-current={activeCat === cat.id ? 'page' : undefined}
              onClick={() => openSettings(cat.id)}
              style={{
                background: activeCat === cat.id ? 'var(--sx-bg-elevated)' : undefined,
                borderColor: activeCat === cat.id ? 'var(--sx-border-subtle)' : undefined
              }}
            >
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {cat.label}
              </span>
              {cat.implementedInPhase !== 'Phase 1' && (
                <Badge tone="neutral">{cat.implementedInPhase.replace('Phase ', 'P')}</Badge>
              )}
            </button>
          ))}
        </nav>

        <Card padding={22}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingBottom: 14, marginBottom: 8, borderBottom: '1px solid var(--sx-border-hairline)', flexWrap: 'wrap' }}>
            <div>
              <h2 className="sx-display" style={{ margin: 0, fontSize: '1.45rem', fontWeight: 500 }}>{activeMeta?.label ?? 'General'}</h2>
              <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--sx-text-secondary)' }}>{activeMeta?.description}</p>
            </div>
            {activeMeta && activeMeta.implementedInPhase !== 'Phase 1' && (
              <Badge tone="info">Full controls in {activeMeta.implementedInPhase}</Badge>
            )}
          </div>

          {activeCat === 'general' && (
            <>
              <SettingRow
                title="Language"
                description="Choose English, Hindi (Devanagari), or Hinglish."
                control={
                  <Select
                    aria-label="Language"
                    value={settings.locale}
                    onChange={(e) => set('locale', e.target.value as Locale)}
                  >
                    {(Object.keys(LOCALE_LABELS) as Locale[]).map((l) => (
                      <option key={l} value={l}>{LOCALE_LABELS[l]}</option>
                    ))}
                  </Select>
                }
              />
              <SettingRow
                title="Restart Onboarding"
                description="Replay the 12-step setup flow without deleting saved data."
                control={
                  <Button onClick={() => void replayOnboarding()}>
                    <RotateCcw size={15} /> Restart
                  </Button>
                }
              />
              <SettingRow
                title="Reset All Settings to Defaults"
                description="Restores preferences only; keeps reminders and workspaces intact."
                control={<Button onClick={() => void resetSettings()}>Reset</Button>}
              />
            </>
          )}

          {activeCat === 'appearance' && (
            <>
              <SettingRow
                title="Theme"
                description="Dark default, crisp Light, follow System, or High-Contrast."
                control={
                  <Select
                    aria-label="Theme"
                    value={settings.theme}
                    onChange={(e) => set('theme', e.target.value as ThemeMode)}
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                    <option value="system">System</option>
                    <option value="high-contrast">High Contrast</option>
                  </Select>
                }
              />
              <SettingRow
                title="High-Contrast Override"
                description="Raises border contrast and removes translucent shadows."
                control={
                  <Switch
                    label="High contrast override"
                    checked={settings.highContrast}
                    onChange={(v) => set('highContrast', v)}
                  />
                }
              />
            </>
          )}

          {activeCat === 'accessibility' && (
            <>
              <SettingRow
                title="Text Size Scale"
                description="Adjust interface font scaling for comfortable reading."
                control={
                  <Select
                    aria-label="Text scale"
                    value={String(settings.textScale)}
                    onChange={(e) => set('textScale', Number(e.target.value) as TextScale)}
                  >
                    {[85, 100, 115, 130, 150].map((v) => (
                      <option key={v} value={v}>{v}%</option>
                    ))}
                  </Select>
                }
              />
              <SettingRow
                title="Reduced Motion"
                description="Collapses transitions and animations to 0ms."
                control={
                  <Switch
                    label="Reduced motion"
                    checked={settings.reducedMotion}
                    onChange={(v) => set('reducedMotion', v)}
                  />
                }
              />
              <SettingRow
                title="Left-Handed Stylus Layout"
                description="Moves the navigation rail to the right edge on tablet and desktop."
                control={
                  <Switch
                    label="Left-handed stylus layout"
                    checked={settings.leftHandedStylus}
                    onChange={(v) => set('leftHandedStylus', v)}
                  />
                }
              />
            </>
          )}

          {activeCat === 'study-preferences' && (
            <>
              <SettingRow
                title="Default Study Mode"
                description="Used by upcoming Planner and Focus Shield modules."
                control={
                  <Select
                    aria-label="Default study mode"
                    value={settings.defaultStudyMode}
                    onChange={(e) => set('defaultStudyMode', e.target.value as SynadexSettings['defaultStudyMode'])}
                  >
                    <option value="standard">Standard</option>
                    <option value="focus">Focus First</option>
                    <option value="revision">Revision First</option>
                  </Select>
                }
              />
              <SettingRow
                title="Daily Study Target (minutes)"
                description="Saved locally for Phase 2 Planner & Dashboard."
                control={
                  <Input
                    type="number"
                    min={15}
                    max={960}
                    step={15}
                    style={{ width: 110 }}
                    value={settings.dailyStudyGoalMinutes}
                    onChange={(e) => set('dailyStudyGoalMinutes', Number(e.target.value) || 60)}
                  />
                }
              />
            </>
          )}

          {activeCat === 'notifications' && (
            <>
              <SettingRow
                title="Enable Local Notifications"
                description="In-app reminder center (OS alarms arrive in Phase 11B)."
                control={
                  <Switch
                    label="Enable notifications"
                    checked={settings.notificationsEnabled}
                    onChange={(v) => set('notificationsEnabled', v)}
                  />
                }
              />
              <SettingRow
                title="Do Not Disturb"
                description="Temporarily suppress all reminders."
                control={
                  <Switch
                    label="Do not disturb"
                    checked={settings.dndEnabled}
                    onChange={(v) => set('dndEnabled', v)}
                  />
                }
              />
              <SettingRow
                title="Quiet Hours"
                description="Suppress reminders between start and end times."
                control={
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <Input type="time" aria-label="Quiet hours start" value={settings.quietHoursStart} onChange={(e) => set('quietHoursStart', e.target.value)} style={{ width: 110 }} />
                    <span>–</span>
                    <Input type="time" aria-label="Quiet hours end" value={settings.quietHoursEnd} onChange={(e) => set('quietHoursEnd', e.target.value)} style={{ width: 110 }} />
                  </div>
                }
              />
              <SettingRow
                title="Hourly Frequency Cap"
                description="Maximum reminders delivered per hour."
                control={
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    style={{ width: 84 }}
                    value={settings.maxNotificationsPerHour}
                    onChange={(e) => set('maxNotificationsPerHour', Math.max(1, Number(e.target.value) || 1))}
                  />
                }
              />
              <div style={{ paddingTop: 12 }}>
                <div style={{ fontWeight: 500, fontSize: '0.875rem', marginBottom: 8 }}>Per-Category Toggles</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                  {(Object.keys(NOTIFICATION_CATEGORY_LABELS) as NotificationCategory[]).map((cat) => {
                    const enabled = !settings.disabledNotificationCategories.includes(cat);
                    return (
                      <label key={cat} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', padding: '6px 10px', border: '1px solid var(--sx-border-subtle)', borderRadius: 'var(--sx-radius-sm)' }}>
                        <span>{NOTIFICATION_CATEGORY_LABELS[cat]}</span>
                        <Switch
                          label={`Toggle ${NOTIFICATION_CATEGORY_LABELS[cat]}`}
                          checked={enabled}
                          onChange={(on) => {
                            const next = on
                              ? settings.disabledNotificationCategories.filter((c) => c !== cat)
                              : [...settings.disabledNotificationCategories, cat];
                            set('disabledNotificationCategories', next);
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeCat === 'storage' && (
            <>
              <SettingRow
                title="Active Source-of-Truth Engine"
                description="Synadex locks exactly ONE active engine per origin (zero dual-write)."
                control={<Badge tone="accent">{activeEngine ?? '—'}</Badge>}
              />
              <SettingRow
                title="Estimated Browser Storage"
                description={
                  storageEstimate
                    ? `${storageEstimate.recordCounts.app_settings} settings · ${storageEstimate.recordCounts.module_states} modules · ${storageEstimate.recordCounts.workspaces} workspaces · ${storageEstimate.recordCounts.notifications} reminders`
                    : 'Estimating…'
                }
                control={
                  <span className="sx-tabular" style={{ fontSize: '0.85rem' }}>
                    {formatBytes(storageEstimate?.usageBytes ?? null)} / {formatBytes(storageEstimate?.quotaBytes ?? null)}
                  </span>
                }
              />
              <SettingRow
                title="Persistent Storage Protection"
                description="Ask browser not to evict local study data under low disk space."
                control={
                  <Button onClick={() => void requestPersistentStorage()}>
                    {storageEstimate?.persisted ? 'Granted' : 'Request'}
                  </Button>
                }
              />
              <SettingRow
                title="Explicit Engine Migration"
                description="Export → verify row counts → import → flip active engine pointer."
                control={
                  <Button onClick={() => void handleMigrate()}>
                    Migrate to {activeEngine === 'sqlite-wasm' ? 'dexie' : 'sqlite-wasm'}
                  </Button>
                }
              />
            </>
          )}

          {activeCat === 'backup' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {backupError && <StateError title="Backup / Restore Error" detail={backupError} />}
              {backupSuccess && <StateSuccess message={backupSuccess} onDismiss={() => setBackupSuccess(null)} />}

              <div style={{ padding: 14, border: '1px solid var(--sx-border-subtle)', borderRadius: 'var(--sx-radius-md)' }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem' }}>Export Portable Backup</h3>
                <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
                  Generates a SHA-256 verified JSON archive. Optionally enter a passphrase (≥ 6 chars) to encrypt with Web Crypto PBKDF2 + AES-GCM-256.
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Input
                    type="password"
                    aria-label="Optional backup encryption passphrase"
                    placeholder="Optional passphrase (leave blank for plain JSON)"
                    value={encryptPassphrase}
                    onChange={(e) => setEncryptPassphrase(e.target.value)}
                    style={{ flex: 1, minWidth: 220 }}
                  />
                  <Button variant="primary" onClick={() => void handleExportBackup()}>
                    <Download size={15} /> Export Backup
                  </Button>
                </div>
              </div>

              <div style={{ padding: 14, border: '1px solid var(--sx-border-subtle)', borderRadius: 'var(--sx-radius-md)' }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem' }}>Import & Restore (with Preview)</h3>
                <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
                  Every backup is SHA-256 verified and previewed before changing any local data.
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  data-testid="backup-file-input"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleFileSelected(e.target.files?.[0])}
                />
                <Button onClick={() => fileRef.current?.click()}>
                  <Upload size={15} /> Choose Backup File
                </Button>

                {needsPassphrase && pendingRawFile && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <Input
                      type="password"
                      aria-label="Decrypt passphrase"
                      placeholder="Enter backup passphrase…"
                      value={decryptPassphrase}
                      onChange={(e) => setDecryptPassphrase(e.target.value)}
                      style={{ flex: 1, minWidth: 180 }}
                    />
                    <Button variant="primary" onClick={() => void attemptParse(pendingRawFile, decryptPassphrase)}>
                      Decrypt & Preview
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeCat === 'privacy' && (
            <>
              <SettingRow
                title="Zero Mandatory Telemetry"
                description="Synadex sends zero study data, analytics, or browsing history."
                control={<Badge tone="success">Enforced</Badge>}
              />
              <SettingRow
                title="Opt-In Diagnostics Preference"
                description="Only used when you explicitly download diagnostics from About."
                control={
                  <Switch
                    label="Opt-in diagnostics"
                    checked={settings.optInDiagnostics}
                    onChange={(v) => set('optInDiagnostics', v)}
                  />
                }
              />
              <SettingRow
                title="Delete All Local Data"
                description="Permanently clears all local settings, modules, workspaces, and reminders."
                control={
                  <Button variant="danger" onClick={() => setConfirmWipeOpen(true)}>
                    <Trash2 size={15} /> Wipe Local Data
                  </Button>
                }
              />
            </>
          )}

          {activeCat === 'performance' && (
            <>
              <SettingRow title="Low-Resource Mode" description="Disables shadows & transitions for low-RAM devices." control={<Switch label="Low resource mode" checked={settings.lowResourceMode} onChange={(v) => set('lowResourceMode', v)} />} />
              <SettingRow title="Battery Saver" description="Pauses optional background ticks/polling." control={<Switch label="Battery saver" checked={settings.batterySaver} onChange={(v) => set('batterySaver', v)} />} />
              <SettingRow title="Data Saver" description="Blocks non-essential network requests in future online modules." control={<Switch label="Data saver" checked={settings.dataSaver} onChange={(v) => set('dataSaver', v)} />} />
              <SettingRow title="Low-Storage Mode" description="Minimizes regenerable caches and warns before large imports." control={<Switch label="Low storage mode" checked={settings.lowStorageMode} onChange={(v) => set('lowStorageMode', v)} />} />
              <SettingRow title="Disable 3D Effects" description="Always use static 2D fallbacks instead of WebGL/Three.js." control={<Switch label="Disable 3D" checked={settings.disable3D} onChange={(v) => set('disable3D', v)} />} />
            </>
          )}

          {activeCat === 'advanced' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
                Disable non-required modules to avoid loading their chunks and reduce memory usage.
              </p>
              {MODULE_MANIFESTS.map((m) => (
                <SettingRow
                  key={m.id}
                  title={`${m.name} (${m.phase})`}
                  description={`${m.description} · Mem: ${m.estimatedMemoryTier}${m.required ? ' · Required' : ''}`}
                  control={
                    <Switch
                      label={`Toggle module ${m.name}`}
                      checked={Boolean(moduleStates[m.id])}
                      disabled={m.required}
                      onChange={(on) => void toggleModule(m.id, on)}
                    />
                  }
                />
              ))}
            </div>
          )}

          {activeCat === 'about' && (
            <Button variant="primary" onClick={() => setRoute('about')}>Open About Synadex</Button>
          )}
          {activeCat === 'help' && (
            <Button variant="primary" onClick={() => openManual()}>Open Offline User Manual</Button>
          )}

          {['examination', 'dashboard', 'focus-shield', 'ai', 'integrations', 'byoc'].includes(activeCat) && (
            <p style={{ margin: '8px 0 0', fontSize: '0.875rem', color: 'var(--sx-text-secondary)' }}>
              This settings section is reserved for <strong>{activeMeta?.implementedInPhase}</strong>.
              No fake or disconnected controls are shown here.
            </p>
          )}
        </Card>
      </div>

      <Dialog
        open={Boolean(restorePreview)}
        title="Restore Preview"
        onClose={() => {
          setRestorePreview(null);
          setPreviewArchive(null);
        }}
      >
        {restorePreview && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.875rem' }}>
            <Badge tone="success">SHA-256 Checksum Verified</Badge>
            <div style={{ color: 'var(--sx-text-secondary)' }}>
              Exported: {new Date(restorePreview.exportedAt).toLocaleString()} · Source: {restorePreview.sourceEngine} · Schema v{restorePreview.schemaVersion}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--sx-border-strong)', textAlign: 'left' }}>
                  <th style={{ padding: 6 }}>Collection</th>
                  <th style={{ padding: 6 }}>Current</th>
                  <th style={{ padding: 6 }}>Incoming</th>
                </tr>
              </thead>
              <tbody className="sx-tabular">
                <tr><td style={{ padding: 6 }}>Settings</td><td style={{ padding: 6 }}>{restorePreview.currentCounts.app_settings}</td><td style={{ padding: 6 }}>{restorePreview.incomingCounts.app_settings}</td></tr>
                <tr><td style={{ padding: 6 }}>Module States</td><td style={{ padding: 6 }}>{restorePreview.currentCounts.module_states}</td><td style={{ padding: 6 }}>{restorePreview.incomingCounts.module_states}</td></tr>
                <tr><td style={{ padding: 6 }}>Workspaces</td><td style={{ padding: 6 }}>{restorePreview.currentCounts.workspaces}</td><td style={{ padding: 6 }}>{restorePreview.incomingCounts.workspaces}</td></tr>
                <tr><td style={{ padding: 6 }}>Notifications</td><td style={{ padding: 6 }}>{restorePreview.currentCounts.notifications}</td><td style={{ padding: 6 }}>{restorePreview.incomingCounts.notifications}</td></tr>
              </tbody>
            </table>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
              <Button onClick={() => void handleConfirmRestore('merge')}>Merge (keep newer)</Button>
              <Button variant="primary" onClick={() => void handleConfirmRestore('replace')}>Replace All</Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog open={confirmWipeOpen} title="Confirm Full Local Wipe" onClose={() => setConfirmWipeOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 10, color: 'var(--sx-status-danger)', alignItems: 'center' }}>
            <ShieldAlert size={20} />
            <strong>This permanently erases all local Synadex records in this browser.</strong>
          </div>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--sx-text-secondary)' }}>
            Export a verified backup first if you want a recovery copy.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setConfirmWipeOpen(false)}>Cancel</Button>
            <HoldToConfirmButton
              label="Hold to Wipe"
              holdMs={1200}
              onConfirm={async () => {
                await wipeAllLocalData();
                setConfirmWipeOpen(false);
              }}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
