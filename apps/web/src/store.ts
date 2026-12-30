import { create } from 'zustand';
import {
  buildSanitizedDiagnostics,
  canToggleModule,
  completeOnboarding,
  createNotification,
  DEFAULT_ONBOARDING_STATE,
  DEFAULT_SETTINGS,
  getDefaultModuleStates,
  MODULE_MANIFESTS,
  restartOnboarding,
  shouldDeliverNotification,
  skipOnboarding,
  type SynadexSettings
} from '@synadex/core';
import {
  DexieAdapter,
  ENGINE_LOCK_KEY,
  initializeStorage,
  migrateStorageEngine,
  SQLiteWasmAdapter,
  StorageLockedByAnotherTabError,
  StorageRecoveryError,
  type DatabaseAdapter,
  type StorageEstimate
} from '@synadex/database';
import {
  detectDeviceCapabilities,
  generateId,
  type BackupArchive,
  type DeviceCapabilities,
  type NotificationCategory,
  type NotificationRecord,
  type OnboardingState,
  type StorageEngineId,
  type WorkspaceRecord
} from '@synadex/shared';
import {
  createBackupArchive,
  decryptBackupEnvelope,
  encryptBackupArchive,
  isEncryptedEnvelope,
  restoreBackupArchive,
  verifyBackupArchive
} from '@synadex/sync';

export type RouteId =
  | 'home'
  | 'study'
  | 'practice'
  | 'mastery'
  | 'focus'
  | 'library'
  | 'assistant'
  | 'ecosystem'
  | 'advanced'
  | 'settings'
  | 'manual'
  | 'about';

export interface ContinuationTarget {
  route: RouteId;
  label: string;
  detail: string;
  updatedAt: string;
}

const SETTING_KEYS = {
  settings: 'app.preferences',
  onboarding: 'app.onboarding',
  continuation: 'app.continuation'
} as const;

export function applyDomPreferences(settings: SynadexSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  let theme = settings.theme;
  if (settings.highContrast) {
    theme = 'high-contrast';
  } else if (theme === 'system') {
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    theme = prefersDark ? 'dark' : 'light';
  }
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-reduced-motion', String(settings.reducedMotion));
  root.setAttribute('data-low-resource', String(settings.lowResourceMode));
  root.style.setProperty('--sx-text-scale', String(settings.textScale / 100));
  root.lang = settings.locale === 'hi' ? 'hi' : 'en';
}

interface AppState {
  status: 'booting' | 'ready' | 'tab-locked' | 'recovery-error' | 'fatal-error';
  errorMessage: string | null;
  fallbackReason: string | null;
  adapter: DatabaseAdapter | null;
  activeEngine: StorageEngineId | null;
  lastBackupAt: string | null;
  storageEstimate: StorageEstimate | null;
  capabilities: DeviceCapabilities;
  isOnline: boolean;

  route: RouteId;
  settingsCategory: string;
  manualAnchor: string | null;
  commandOpen: boolean;
  notificationsOpen: boolean;
  toast: { message: string; tone: 'success' | 'error' } | null;

  settings: SynadexSettings;
  moduleStates: Record<string, boolean>;
  onboarding: OnboardingState;
  notifications: NotificationRecord[];
  workspaces: WorkspaceRecord[];
  activeWorkspaceId: string;
  lastContinuation: ContinuationTarget | null;

  boot: () => Promise<void>;
  setRoute: (route: RouteId) => void;
  openSettings: (category?: string) => void;
  openManual: (anchor?: string) => void;
  setCommandOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setOnline: (online: boolean) => void;
  clearToast: () => void;
  notifyToast: (message: string, tone?: 'success' | 'error') => void;

  updateSettings: (patch: Partial<SynadexSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  toggleModule: (moduleId: string, enabled: boolean) => Promise<{ ok: boolean; reason?: string }>;
  updateOnboarding: (patch: Partial<OnboardingState>) => Promise<void>;
  finishOnboarding: () => Promise<void>;
  skipAllOnboarding: () => Promise<void>;
  replayOnboarding: () => Promise<void>;
  createWorkspace: (name: string, kind: WorkspaceRecord['kind']) => Promise<void>;
  setActiveWorkspace: (id: string) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  setContinuation: (target: Omit<ContinuationTarget, 'updatedAt'>) => Promise<void>;

  addNotification: (category: NotificationCategory, title: string, body: string) => Promise<{ delivered: boolean; reason?: string }>;
  markNotificationRead: (id: string) => Promise<void>;
  snoozeNotification: (id: string, minutes: number) => Promise<void>;
  dismissNotification: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;

  refreshStorageEstimate: () => Promise<void>;
  requestPersistentStorage: () => Promise<boolean>;
  exportBackupJson: (passphrase?: string) => Promise<string>;
  parseBackupFile: (rawText: string, passphrase?: string) => Promise<BackupArchive>;
  applyRestore: (archive: BackupArchive, mode: 'merge' | 'replace') => Promise<void>;
  migrateToEngine: (target: StorageEngineId) => Promise<void>;
  wipeAllLocalData: () => Promise<void>;
  exportDiagnosticsJson: () => Promise<string>;
}

async function hydrateFromAdapter(adapter: DatabaseAdapter) {
  const [settingsRow, onboardingRow, contRow, moduleRows, notifications, workspaces, lastBackupMeta, estimate] =
    await Promise.all([
      adapter.getSetting(SETTING_KEYS.settings),
      adapter.getSetting(SETTING_KEYS.onboarding),
      adapter.getSetting(SETTING_KEYS.continuation),
      adapter.getModuleStates(),
      adapter.getNotifications(false),
      adapter.getWorkspaces(),
      adapter.getMeta('last_backup_at'),
      adapter.estimateStorage()
    ]);

  let settings: SynadexSettings = { ...DEFAULT_SETTINGS };
  if (settingsRow) {
    try {
      settings = { ...DEFAULT_SETTINGS, ...JSON.parse(settingsRow.value_json) };
    } catch {
      settings = { ...DEFAULT_SETTINGS };
    }
  }

  let onboarding: OnboardingState = { ...DEFAULT_ONBOARDING_STATE };
  if (onboardingRow) {
    try {
      onboarding = { ...DEFAULT_ONBOARDING_STATE, ...JSON.parse(onboardingRow.value_json) };
    } catch {
      onboarding = { ...DEFAULT_ONBOARDING_STATE };
    }
  }

  let lastContinuation: ContinuationTarget | null = null;
  if (contRow) {
    try {
      lastContinuation = JSON.parse(contRow.value_json) as ContinuationTarget;
    } catch {
      lastContinuation = null;
    }
  }

  const moduleStates = getDefaultModuleStates();
  for (const row of moduleRows) {
    const mod = MODULE_MANIFESTS.find((m) => m.id === row.module_id);
    if (mod) moduleStates[row.module_id] = mod.required ? true : row.enabled;
  }

  let wsList = workspaces;
  if (wsList.length === 0) {
    const ts = Date.now();
    const defWs: WorkspaceRecord = {
      id: 'default',
      name: 'Main Study Desk',
      kind: 'default',
      is_active: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      revision: 1,
      device_id: adapter.deviceId
    };
    await adapter.upsertWorkspace(defWs);
    wsList = [defWs];
  }
  const activeWs = wsList.find((w) => w.is_active) ?? wsList[0]!;

  return {
    settings,
    onboarding,
    moduleStates,
    notifications,
    workspaces: wsList,
    activeWorkspaceId: activeWs.id,
    lastContinuation,
    lastBackupAt: lastBackupMeta?.value ?? null,
    storageEstimate: estimate
  };
}

export const useAppStore = create<AppState>((set, get) => ({
  status: 'booting',
  errorMessage: null,
  fallbackReason: null,
  adapter: null,
  activeEngine: null,
  lastBackupAt: null,
  storageEstimate: null,
  capabilities: detectDeviceCapabilities(),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,

  route: 'home',
  settingsCategory: 'general',
  manualAnchor: null,
  commandOpen: false,
  notificationsOpen: false,
  toast: null,

  settings: DEFAULT_SETTINGS,
  moduleStates: getDefaultModuleStates(),
  onboarding: DEFAULT_ONBOARDING_STATE,
  notifications: [],
  workspaces: [],
  activeWorkspaceId: 'default',
  lastContinuation: null,

  boot: async () => {
    try {
      const capabilities = detectDeviceCapabilities();
      const result = await initializeStorage();
      const hydrated = await hydrateFromAdapter(result.adapter);
      applyDomPreferences(hydrated.settings);
      set({
        status: 'ready',
        errorMessage: null,
        fallbackReason: result.fallbackReason,
        adapter: result.adapter,
        activeEngine: result.engine,
        capabilities,
        isOnline: capabilities.isOnline,
        ...hydrated
      });
    } catch (err) {
      if (err instanceof StorageLockedByAnotherTabError) {
        set({ status: 'tab-locked', errorMessage: err.message });
        return;
      }
      if (err instanceof StorageRecoveryError) {
        set({ status: 'recovery-error', errorMessage: err.message, activeEngine: err.lockedEngine });
        return;
      }
      set({
        status: 'fatal-error',
        errorMessage: err instanceof Error ? err.message : String(err)
      });
    }
  },

  setRoute: (route) => set({ route }),
  openSettings: (category = 'general') => set({ route: 'settings', settingsCategory: category }),
  openManual: (anchor) => set({ route: 'manual', manualAnchor: anchor ?? null }),
  setCommandOpen: (open) => set({ commandOpen: open }),
  setNotificationsOpen: (open) => set({ notificationsOpen: open }),
  setOnline: (online) => set({ isOnline: online }),
  clearToast: () => set({ toast: null }),
  notifyToast: (message, tone = 'success') => set({ toast: { message, tone } }),

  updateSettings: async (patch) => {
    const { adapter, settings } = get();
    const next = { ...settings, ...patch };
    applyDomPreferences(next);
    set({ settings: next });
    if (adapter) {
      await adapter.setSetting(SETTING_KEYS.settings, JSON.stringify(next));
      await get().refreshStorageEstimate();
    }
  },

  resetSettings: async () => {
    const { adapter } = get();
    const next = { ...DEFAULT_SETTINGS };
    applyDomPreferences(next);
    set({ settings: next, toast: { message: 'Settings reset to defaults.', tone: 'success' } });
    if (adapter) {
      await adapter.setSetting(SETTING_KEYS.settings, JSON.stringify(next));
      await get().refreshStorageEstimate();
    }
  },

  toggleModule: async (moduleId, enabled) => {
    const { adapter, moduleStates } = get();
    const check = canToggleModule(moduleId, enabled, moduleStates);
    if (!check.ok) {
      set({ toast: { message: check.reason ?? 'Cannot toggle module.', tone: 'error' } });
      return check;
    }
    const next = { ...moduleStates, [moduleId]: enabled };
    set({ moduleStates: next });
    if (adapter) {
      await adapter.setModuleState(moduleId, enabled);
      await get().refreshStorageEstimate();
    }
    return { ok: true };
  },

  updateOnboarding: async (patch) => {
    const { adapter, onboarding, updateSettings } = get();
    const next = { ...onboarding, ...patch };
    set({ onboarding: next });
    if (patch.language) {
      await updateSettings({ locale: patch.language });
    }
    if (adapter) {
      await adapter.setSetting(SETTING_KEYS.onboarding, JSON.stringify(next));
    }
  },

  finishOnboarding: async () => {
    const { adapter, onboarding, updateSettings } = get();
    const next = completeOnboarding(onboarding);
    set({ onboarding: next, toast: { message: 'Workspace setup saved locally.', tone: 'success' } });
    if (onboarding.dailyStudyMinutes) {
      await updateSettings({ dailyStudyGoalMinutes: onboarding.dailyStudyMinutes });
    }
    if (adapter) {
      await adapter.setSetting(SETTING_KEYS.onboarding, JSON.stringify(next));
      await get().refreshStorageEstimate();
    }
  },

  skipAllOnboarding: async () => {
    const { adapter, onboarding } = get();
    const next = skipOnboarding(onboarding);
    set({ onboarding: next });
    if (adapter) {
      await adapter.setSetting(SETTING_KEYS.onboarding, JSON.stringify(next));
    }
  },

  replayOnboarding: async () => {
    const { adapter, onboarding } = get();
    const next = restartOnboarding(onboarding);
    set({ onboarding: next });
    if (adapter) {
      await adapter.setSetting(SETTING_KEYS.onboarding, JSON.stringify(next));
    }
  },

  createWorkspace: async (name, kind) => {
    const { adapter, workspaces } = get();
    if (!adapter || !name.trim()) return;
    const ts = Date.now();
    const id = generateId();
    const created: WorkspaceRecord = {
      id,
      name: name.trim(),
      kind,
      is_active: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      revision: 1,
      device_id: adapter.deviceId
    };
    for (const w of workspaces) {
      if (w.is_active) await adapter.upsertWorkspace({ ...w, is_active: false, updated_at: ts });
    }
    await adapter.upsertWorkspace(created);
    const updated = await adapter.getWorkspaces();
    set({
      workspaces: updated,
      activeWorkspaceId: id,
      toast: { message: `Switched to workspace "${created.name}".`, tone: 'success' }
    });
    await get().refreshStorageEstimate();
  },

  setActiveWorkspace: async (id) => {
    const { adapter, workspaces } = get();
    if (!adapter) return;
    const ts = Date.now();
    for (const w of workspaces) {
      const shouldActive = w.id === id;
      if (w.is_active !== shouldActive) {
        await adapter.upsertWorkspace({ ...w, is_active: shouldActive, updated_at: ts });
      }
    }
    set({ workspaces: await adapter.getWorkspaces(), activeWorkspaceId: id });
  },

  deleteWorkspace: async (id) => {
    const { adapter, workspaces } = get();
    if (!adapter || workspaces.length <= 1 || id === 'default') return;
    const target = workspaces.find((w) => w.id === id);
    if (!target) return;
    await adapter.upsertWorkspace({ ...target, is_active: false, deleted_at: Date.now(), updated_at: Date.now() });
    const remaining = await adapter.getWorkspaces();
    const fallback = remaining[0];
    if (fallback && !remaining.some((w) => w.is_active)) {
      await adapter.upsertWorkspace({ ...fallback, is_active: true, updated_at: Date.now() });
    }
    const finalList = await adapter.getWorkspaces();
    const nextActive = finalList.find((w) => w.is_active) ?? finalList[0];
    set({ workspaces: finalList, activeWorkspaceId: nextActive?.id ?? 'default' });
    await get().refreshStorageEstimate();
  },

  setContinuation: async (target) => {
    const { adapter } = get();
    const full: ContinuationTarget = { ...target, updatedAt: new Date().toISOString() };
    set({ lastContinuation: full });
    if (adapter) {
      await adapter.setSetting(SETTING_KEYS.continuation, JSON.stringify(full));
    }
  },

  addNotification: async (category, title, body) => {
    const { adapter, settings, notifications } = get();
    if (!adapter) return { delivered: false, reason: 'Storage not ready.' };
    const oneHourAgo = Date.now() - 3600_000;
    const recent = notifications.filter((n) => n.created_at >= oneHourAgo).length;
    const gate = shouldDeliverNotification(category, settings, recent);
    if (!gate.deliver) return { delivered: false, reason: gate.reason };
    const rec = createNotification(adapter.deviceId, category, title, body);
    await adapter.upsertNotification(rec);
    const updated = await adapter.getNotifications(false);
    set({ notifications: updated });
    await get().refreshStorageEstimate();
    return { delivered: true };
  },

  markNotificationRead: async (id) => {
    const { adapter, notifications } = get();
    if (!adapter) return;
    const target = notifications.find((n) => n.id === id);
    if (!target) return;
    await adapter.upsertNotification({ ...target, read_at: Date.now(), updated_at: Date.now() });
    set({ notifications: await adapter.getNotifications(false) });
  },

  snoozeNotification: async (id, minutes) => {
    const { adapter, notifications } = get();
    if (!adapter) return;
    const target = notifications.find((n) => n.id === id);
    if (!target) return;
    const until = Date.now() + minutes * 60_000;
    await adapter.upsertNotification({ ...target, snoozed_until: until, updated_at: Date.now() });
    set({
      notifications: await adapter.getNotifications(false),
      toast: { message: `Snoozed for ${minutes} min.`, tone: 'success' }
    });
  },

  dismissNotification: async (id) => {
    const { adapter, notifications } = get();
    if (!adapter) return;
    const target = notifications.find((n) => n.id === id);
    if (!target) return;
    await adapter.upsertNotification({ ...target, dismissed: true, updated_at: Date.now() });
    set({ notifications: await adapter.getNotifications(false) });
  },

  deleteNotification: async (id) => {
    const { adapter } = get();
    if (!adapter) return;
    await adapter.deleteNotification(id);
    set({ notifications: await adapter.getNotifications(false) });
    await get().refreshStorageEstimate();
  },

  refreshStorageEstimate: async () => {
    const { adapter } = get();
    if (!adapter) return;
    const est = await adapter.estimateStorage();
    set({ storageEstimate: est });
  },

  requestPersistentStorage: async () => {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    const granted = await navigator.storage.persist();
    await get().refreshStorageEstimate();
    set({
      toast: {
        message: granted
          ? 'Persistent storage granted by browser.'
          : 'Browser declined persistent storage — keep regular backups.',
        tone: granted ? 'success' : 'error'
      }
    });
    return granted;
  },

  exportBackupJson: async (passphrase) => {
    const { adapter } = get();
    if (!adapter) throw new Error('Storage not ready.');
    const archive = await createBackupArchive(adapter);
    const ts = new Date().toISOString();
    await adapter.setMeta('last_backup_at', ts);
    set({ lastBackupAt: ts });
    if (passphrase && passphrase.trim().length > 0) {
      const envelope = await encryptBackupArchive(archive, passphrase);
      return JSON.stringify(envelope, null, 2);
    }
    return JSON.stringify(archive, null, 2);
  },

  parseBackupFile: async (rawText, passphrase) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error('File is not valid JSON.');
    }
    if (isEncryptedEnvelope(parsed)) {
      if (!passphrase) {
        throw new Error('ENCRYPTED_NEEDS_PASSPHRASE');
      }
      return decryptBackupEnvelope(parsed, passphrase);
    }
    return verifyBackupArchive(parsed);
  },

  applyRestore: async (archive, mode) => {
    const { adapter } = get();
    if (!adapter) throw new Error('Storage not ready.');
    await restoreBackupArchive(adapter, archive, mode);
    const hydrated = await hydrateFromAdapter(adapter);
    applyDomPreferences(hydrated.settings);
    set({
      ...hydrated,
      toast: { message: `Backup restored (${mode}).`, tone: 'success' }
    });
  },

  migrateToEngine: async (target) => {
    const { adapter, activeEngine } = get();
    if (!adapter || !activeEngine) throw new Error('Storage not ready.');
    if (target === activeEngine) return;
    const targetAdapter =
      target === 'sqlite-wasm' ? await SQLiteWasmAdapter.openOpfs() : await DexieAdapter.open();
    try {
      await migrateStorageEngine(adapter, targetAdapter);
      await adapter.close();
      const hydrated = await hydrateFromAdapter(targetAdapter);
      applyDomPreferences(hydrated.settings);
      set({
        adapter: targetAdapter,
        activeEngine: targetAdapter.engine,
        fallbackReason: null,
        ...hydrated,
        toast: { message: `Migrated active storage engine to ${targetAdapter.engine}.`, tone: 'success' }
      });
    } catch (err) {
      await targetAdapter.close();
      throw err;
    }
  },

  wipeAllLocalData: async () => {
    const { adapter } = get();
    if (!adapter) return;
    await adapter.wipeAllData();
    try {
      const { openDefaultBlobStore } = await import('@synadex/database/blob-store');
      const bs = await openDefaultBlobStore();
      await bs.clear();
    } catch {
      // Ignore blob cleanup failure if storage API is unavailable.
    }
    const defaults = { ...DEFAULT_SETTINGS };
    applyDomPreferences(defaults);
    set({
      settings: defaults,
      onboarding: { ...DEFAULT_ONBOARDING_STATE },
      moduleStates: getDefaultModuleStates(),
      notifications: [],
      lastBackupAt: null,
      toast: { message: 'All local study data wiped.', tone: 'success' }
    });
    await get().refreshStorageEstimate();
  },

  exportDiagnosticsJson: async () => {
    const { adapter, capabilities, moduleStates } = get();
    if (!adapter) throw new Error('Storage not ready.');
    const estimate = await adapter.estimateStorage();
    const enabledModuleCount = Object.values(moduleStates).filter(Boolean).length;
    const payload = buildSanitizedDiagnostics({
      estimate,
      capabilities,
      enabledModuleCount,
      totalModuleCount: MODULE_MANIFESTS.length
    });
    return JSON.stringify(payload, null, 2);
  }
}));

export function readLockedEngineHint(): string | null {
  try {
    return localStorage.getItem(ENGINE_LOCK_KEY);
  } catch {
    return null;
  }
}
