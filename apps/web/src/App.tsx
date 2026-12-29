import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Bell,
  BookMarked,
  BookOpen,
  Compass,
  FileQuestion,
  FlaskConical,
  Home,
  Info,
  Layers,
  Menu,
  Network,
  Search,
  Settings,
  Shield,
  Sparkles
} from 'lucide-react';
import { translate } from '@synadex/shared';
import { Button, Dialog, Kbd, StateError, StateLoading, StateOffline, StateSuccess, SynadexLogo } from '@synadex/ui';
import { CommandPalette } from './components/CommandPalette';
import { HomeView } from './components/HomeView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OnboardingModal } from './components/OnboardingModal';
import { StorageErrorScreen } from './components/StorageErrorScreen';
import { useAppStore, type RouteId } from './store';

const StudyHubView = lazy(() => import('./views/StudyHubView').then((m) => ({ default: m.StudyHubView })));
const PracticeView = lazy(() => import('./views/PracticeView').then((m) => ({ default: m.PracticeView })));
const MasteryView = lazy(() => import('./views/MasteryView').then((m) => ({ default: m.MasteryView })));
const FocusView = lazy(() => import('./views/FocusView').then((m) => ({ default: m.FocusView })));
const LibraryView = lazy(() => import('./views/LibraryView').then((m) => ({ default: m.LibraryView })));
const AssistantView = lazy(() => import('./views/AssistantView').then((m) => ({ default: m.AssistantView })));
const EcosystemView = lazy(() => import('./views/EcosystemView').then((m) => ({ default: m.EcosystemView })));
const AdvancedView = lazy(() => import('./views/AdvancedView').then((m) => ({ default: m.AdvancedView })));
const SettingsView = lazy(() => import('./components/SettingsView').then((m) => ({ default: m.SettingsView })));
const ManualView = lazy(() => import('./components/ManualView').then((m) => ({ default: m.ManualView })));
const AboutView = lazy(() => import('./components/AboutView').then((m) => ({ default: m.AboutView })));

const ROUTE_TITLES: Record<RouteId, string> = {
  home: 'Core Workspace',
  study: 'Study Hub',
  practice: 'Practice & CBT',
  mastery: 'Mastery & Graph',
  focus: 'Focus Shield',
  library: 'Library & Sync',
  assistant: 'Logic & AI Lab',
  ecosystem: 'Discovery & Cal',
  advanced: 'Advanced Lab',
  settings: 'Settings',
  manual: 'Offline User Manual',
  about: 'About'
};

interface NavEntry {
  id: RouteId;
  label: string;
  icon: typeof Home;
  moduleGate?: string[];
}

export function App() {
  const status = useAppStore((s) => s.status);
  const errorMessage = useAppStore((s) => s.errorMessage);
  const boot = useAppStore((s) => s.boot);
  const route = useAppStore((s) => s.route);
  const setRoute = useAppStore((s) => s.setRoute);
  const settings = useAppStore((s) => s.settings);
  const moduleStates = useAppStore((s) => s.moduleStates);
  const activeEngine = useAppStore((s) => s.activeEngine);
  const isOnline = useAppStore((s) => s.isOnline);
  const setOnline = useAppStore((s) => s.setOnline);
  const commandOpen = useAppStore((s) => s.commandOpen);
  const notificationsOpen = useAppStore((s) => s.notificationsOpen);
  const onboardingCompleted = useAppStore((s) => s.onboarding.completed);
  const setCommandOpen = useAppStore((s) => s.setCommandOpen);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const notifications = useAppStore((s) => s.notifications);
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);

  const [moreOpen, setMoreOpen] = useState(false);

  const t = (k: Parameters<typeof translate>[1]) => translate(settings.locale, k);
  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const motionOff = settings.reducedMotion || settings.lowResourceMode;
  const modalOpen = commandOpen || notificationsOpen || !onboardingCompleted || moreOpen;

  useEffect(() => {
    void boot();
  }, [boot]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setOnline]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(clearToast, 4000);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  useEffect(() => {
    if (status !== 'ready' || motionOff || modalOpen) return;
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false;
    let rafId = 0;
    let destroy: (() => void) | undefined;
    void import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({
        duration: 0.9,
        easing: (x) => Math.min(1, 1.001 - Math.pow(2, -10 * x)),
        smoothWheel: true,
        touchMultiplier: 1.5
      });
      const raf = (time: number) => {
        lenis.raf(time);
        rafId = window.requestAnimationFrame(raf);
      };
      rafId = window.requestAnimationFrame(raf);
      destroy = () => lenis.destroy();
    });
    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      destroy?.();
    };
  }, [status, motionOff, modalOpen]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  if (status === 'booting') {
    return (
      <main style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div style={{ width: '100%', maxWidth: 360 }}>
          <StateLoading label="Initializing local Synadex storage…" />
        </div>
      </main>
    );
  }

  if (status === 'tab-locked' || status === 'recovery-error' || status === 'fatal-error') {
    return (
      <StorageErrorScreen
        kind={status}
        message={errorMessage ?? 'Unable to open local storage.'}
        onRetry={() => void boot()}
      />
    );
  }

  const isVisible = (entry: NavEntry) => {
    if (!entry.moduleGate) return true;
    return entry.moduleGate.some((id) => moduleStates[id] !== false);
  };

  const workspaceEntries: NavEntry[] = [
    { id: 'home', label: t('nav.home'), icon: Home },
    { id: 'study', label: 'Study Hub', icon: Layers, moduleGate: ['exam-engine', 'study-planner', 'dashboard', 'workspace'] },
    { id: 'practice', label: 'Practice & CBT', icon: FileQuestion, moduleGate: ['question-bank', 'mock-tests'] },
    { id: 'mastery', label: 'Mastery & Graph', icon: Network, moduleGate: ['revision', 'analytics', 'knowledge-graph'] },
    { id: 'focus', label: 'Focus Shield', icon: Shield, moduleGate: ['focus-shield'] },
    { id: 'library', label: 'Library & Sync', icon: BookMarked, moduleGate: ['notes', 'integrations', 'byoc-sync'] }
  ];
  const workspaceNav = workspaceEntries.filter(isVisible);

  const toolsEntries: NavEntry[] = [
    { id: 'assistant', label: 'Logic & AI', icon: Sparkles, moduleGate: ['ai-assistant'] },
    { id: 'ecosystem', label: 'Discovery & Cal', icon: Compass, moduleGate: ['resource-discovery'] },
    { id: 'advanced', label: 'Advanced Lab', icon: FlaskConical, moduleGate: ['automation', 'plugins'] }
  ];
  const toolsNav = toolsEntries.filter(isVisible);

  const systemNav: NavEntry[] = [
    { id: 'settings', label: t('nav.settings'), icon: Settings },
    { id: 'manual', label: t('nav.manual'), icon: BookOpen },
    { id: 'about', label: t('nav.about'), icon: Info }
  ];

  const renderNavBtn = ({ id, label, icon: Icon }: NavEntry) => {
    const active = route === id;
    return (
      <button
        key={id}
        type="button"
        className="sx-nav-btn"
        aria-current={active ? 'page' : undefined}
        onClick={() => setRoute(id)}
      >
        {active && (
          <motion.span
            layoutId="sx-active-nav"
            className="sx-nav-pill"
            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
          />
        )}
        <span className="sx-nav-content">
          <Icon size={16} strokeWidth={active ? 2.1 : 1.65} className="sx-nav-icon" />
          <span className="sx-sidebar-label" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {label}
          </span>
        </span>
      </button>
    );
  };

  const engineTag =
    activeEngine === 'sqlite-wasm' ? 'SQLite' : activeEngine === 'dexie' ? 'IndexedDB' : 'Local';

  return (
    <MotionConfig reducedMotion={motionOff ? 'always' : 'user'}>
      <div className="sx-shell" data-left-handed={String(settings.leftHandedStylus)}>
        <a href="#main-content" className="sx-skip-link">Skip to content</a>

        <aside className="sx-sidebar" aria-label="Primary navigation">
          <div className="sx-sidebar-brand">
            <span className="sx-sidebar-wordmark-hide"><SynadexLogo size={26} showWordmark /></span>
            <span className="sx-mono sx-sidebar-label" style={{ fontSize: '0.6875rem', color: 'var(--sx-text-muted)' }}>v1.0-rc</span>
          </div>

          <div className="sx-eyebrow sx-sidebar-section-label">Workspace</div>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{workspaceNav.map(renderNavBtn)}</nav>

          {toolsNav.length > 0 && (
            <>
              <div className="sx-eyebrow sx-sidebar-section-label" style={{ marginTop: 14 }}>Optional Labs</div>
              <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{toolsNav.map(renderNavBtn)}</nav>
            </>
          )}

          <div className="sx-eyebrow sx-sidebar-section-label" style={{ marginTop: 14 }}>System</div>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{systemNav.map(renderNavBtn)}</nav>

          <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--sx-border-hairline)', display: 'flex', flexDirection: 'column', gap: 2 }}>
            <button type="button" className="sx-nav-btn" onClick={() => setCommandOpen(true)}>
              <span className="sx-nav-content">
                <Search size={16} strokeWidth={1.65} style={{ flexShrink: 0 }} />
                <span className="sx-sidebar-label" style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Commands</span>
                <span className="sx-sidebar-label" style={{ flexShrink: 0 }}><Kbd>⌘K</Kbd></span>
              </span>
            </button>
            <button type="button" className="sx-nav-btn" onClick={() => setNotificationsOpen(true)}>
              <span className="sx-nav-content">
                <Bell size={16} strokeWidth={1.65} style={{ flexShrink: 0 }} />
                <span className="sx-sidebar-label" style={{ flex: 1 }}>Notifications</span>
                {unreadCount > 0 && (
                  <span className="sx-sidebar-label sx-tabular sx-mono" style={{ fontSize: '0.6875rem', color: 'var(--sx-accent-primary)' }}>{unreadCount}</span>
                )}
              </span>
            </button>
          </div>
        </aside>

        <div className="sx-main-col">
          {!isOnline && <StateOffline label={t('status.offline')} />}

          <header className="sx-topbar">
            <div className="sx-topbar-crumb">
              <span style={{ color: 'var(--sx-text-muted)' }}>Synadex</span>
              <span className="sx-topbar-crumb-sub" aria-hidden="true" style={{ color: 'var(--sx-border-strong)' }}>/</span>
              <span className="sx-topbar-crumb-sub" style={{ color: 'var(--sx-text-primary)', fontWeight: 500 }}>{ROUTE_TITLES[route]}</span>
            </div>

            <div className="sx-topbar-actions">
              <span className="sx-badge sx-topbar-crumb-sub" title={`Active storage engine: ${engineTag}`}>
                <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: isOnline ? 'var(--sx-status-success)' : 'var(--sx-status-info)' }} />
                {engineTag} · {isOnline ? 'Ready' : 'Offline'}
              </span>
              <Button size="sm" onClick={() => setCommandOpen(true)} aria-label="Open command palette">
                <Search size={14} strokeWidth={1.75} />
                <span>{t('common.search')}</span>
                <Kbd>Ctrl+K</Kbd>
              </Button>
              <Button size="sm" variant="ghost" aria-label="Open notifications" onClick={() => setNotificationsOpen(true)}>
                <Bell size={16} strokeWidth={1.75} />
                {unreadCount > 0 && <span className="sx-tabular">{unreadCount}</span>}
              </Button>
            </div>
          </header>

          <main id="main-content" className="sx-content" tabIndex={-1}>
            <AnimatePresence>
              {toast && (
                <motion.div key="sx-toast" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} style={{ marginBottom: 16 }}>
                  {toast.tone === 'success' ? <StateSuccess message={toast.message} onDismiss={clearToast} /> : <StateError title="Notice" detail={toast.message} />}
                </motion.div>
              )}
            </AnimatePresence>

            <Suspense fallback={<StateLoading label={t('status.loading')} />}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={route}
                  initial={motionOff ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={motionOff ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: motionOff ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  {route === 'home' && <HomeView />}
                  {route === 'study' && <StudyHubView />}
                  {route === 'practice' && <PracticeView />}
                  {route === 'mastery' && <MasteryView />}
                  {route === 'focus' && <FocusView />}
                  {route === 'library' && <LibraryView />}
                  {route === 'assistant' && <AssistantView />}
                  {route === 'ecosystem' && <EcosystemView />}
                  {route === 'advanced' && <AdvancedView />}
                  {route === 'settings' && <SettingsView />}
                  {route === 'manual' && <ManualView />}
                  {route === 'about' && <AboutView />}
                </motion.div>
              </AnimatePresence>
            </Suspense>
          </main>
        </div>

        <nav className="sx-bottom-nav" aria-label="Mobile navigation">
          <button type="button" aria-current={route === 'home' ? 'page' : undefined} onClick={() => setRoute('home')}><Home size={18} strokeWidth={route === 'home' ? 2.15 : 1.6} /><span>Home</span></button>
          <button type="button" aria-current={route === 'study' ? 'page' : undefined} onClick={() => setRoute('study')}><Layers size={18} strokeWidth={route === 'study' ? 2.15 : 1.6} /><span>Study</span></button>
          <button type="button" aria-current={route === 'practice' ? 'page' : undefined} onClick={() => setRoute('practice')}><FileQuestion size={18} strokeWidth={route === 'practice' ? 2.15 : 1.6} /><span>CBT</span></button>
          <button type="button" aria-current={route === 'focus' ? 'page' : undefined} onClick={() => setRoute('focus')}><Shield size={18} strokeWidth={route === 'focus' ? 2.15 : 1.6} /><span>Focus</span></button>
          <button type="button" onClick={() => setMoreOpen(true)}><Menu size={18} strokeWidth={1.6} /><span>More</span></button>
        </nav>

        <Dialog open={moreOpen} title="All Workspaces & Tools" onClose={() => setMoreOpen(false)} maxWidth={420}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[...workspaceNav, ...toolsNav, ...systemNav].map((entry) => {
              const Icon = entry.icon;
              const isActive = route === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className="sx-cmd-item"
                  aria-selected={isActive}
                  onClick={() => { setRoute(entry.id); setMoreOpen(false); }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    <Icon size={16} strokeWidth={isActive ? 2.1 : 1.65} style={{ color: isActive ? 'var(--sx-accent-primary)' : 'var(--sx-text-muted)' }} />
                    <span>{entry.label}</span>
                  </span>
                  {isActive && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--sx-accent-primary)' }} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </Dialog>

        <OnboardingModal />
        <CommandPalette />
        <NotificationsDrawer />
      </div>
    </MotionConfig>
  );
}
