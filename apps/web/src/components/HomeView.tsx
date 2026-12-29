import { useEffect, useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  ArrowRight,
  BookMarked,
  Database,
  FileQuestion,
  HardDrive,
  HelpCircle,
  Layers,
  Network,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Wifi,
  WifiOff
} from 'lucide-react';
import { MODULE_MANIFESTS, type ModuleCategory } from '@synadex/core';
import { translate } from '@synadex/shared';
import {
  AnimatedTabs,
  Badge,
  Button,
  CountUpMetric,
  HairlineFigure,
  Kbd,
  SpotlightCard
} from '@synadex/ui';
import { useAppStore, type RouteId } from '../store';

type FilterTab = 'all' | 'study' | 'practice' | 'focus' | 'ecosystem';

const CATEGORY_MAP: Record<FilterTab, ModuleCategory[]> = {
  all: ['core', 'study', 'practice', 'focus', 'integration', 'advanced'],
  study: ['study'],
  practice: ['practice'],
  focus: ['focus'],
  ecosystem: ['integration', 'advanced']
};

const MODULE_ROUTE: Record<string, RouteId> = {
  core: 'settings',
  'design-system': 'settings',
  settings: 'settings',
  onboarding: 'home',
  'help-manual': 'manual',
  dashboard: 'study',
  'exam-engine': 'study',
  'study-planner': 'study',
  workspace: 'study',
  'question-bank': 'practice',
  'mock-tests': 'practice',
  revision: 'mastery',
  analytics: 'mastery',
  'knowledge-graph': 'mastery',
  'focus-shield': 'focus',
  notes: 'library',
  integrations: 'library',
  'byoc-sync': 'library',
  'ai-assistant': 'assistant',
  'resource-discovery': 'ecosystem',
  automation: 'advanced',
  plugins: 'advanced'
};

export function HomeView() {
  const settings = useAppStore((s) => s.settings);
  const activeEngine = useAppStore((s) => s.activeEngine);
  const fallbackReason = useAppStore((s) => s.fallbackReason);
  const moduleStates = useAppStore((s) => s.moduleStates);
  const isOnline = useAppStore((s) => s.isOnline);
  const lastBackupAt = useAppStore((s) => s.lastBackupAt);
  const storageEstimate = useAppStore((s) => s.storageEstimate);
  const lastContinuation = useAppStore((s) => s.lastContinuation);
  const setRoute = useAppStore((s) => s.setRoute);
  const openSettings = useAppStore((s) => s.openSettings);
  const openManual = useAppStore((s) => s.openManual);
  const replayOnboarding = useAppStore((s) => s.replayOnboarding);
  const setCommandOpen = useAppStore((s) => s.setCommandOpen);

  const [moduleTab, setModuleTab] = useState<FilterTab>('all');
  const rootRef = useRef<HTMLDivElement>(null);
  const [gridRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 });

  const t = (k: Parameters<typeof translate>[1]) => translate(settings.locale, k);
  const enabledCount = Object.values(moduleStates).filter(Boolean).length;
  const implementedCount = MODULE_MANIFESTS.filter((m) => m.implemented).length;
  const engineLabel =
    activeEngine === 'sqlite-wasm'
      ? 'SQLite WASM'
      : activeEngine === 'dexie'
        ? 'Dexie (IndexedDB)'
        : '—';

  const visibleModules = useMemo(
    () => MODULE_MANIFESTS.filter((m) => m.category !== 'core' && CATEGORY_MAP[moduleTab].includes(m.category)),
    [moduleTab]
  );

  const domainModules = useMemo(() => MODULE_MANIFESTS.filter((m) => m.category !== 'core'), []);
  const tabItems = useMemo(
    () => [
      { id: 'all' as FilterTab, label: 'All', count: domainModules.length },
      { id: 'study' as FilterTab, label: 'Study', count: domainModules.filter((m) => m.category === 'study').length },
      { id: 'practice' as FilterTab, label: 'Practice', count: domainModules.filter((m) => m.category === 'practice').length },
      { id: 'focus' as FilterTab, label: 'Focus', count: domainModules.filter((m) => m.category === 'focus').length },
      { id: 'ecosystem' as FilterTab, label: 'Ecosystem', count: domainModules.filter((m) => m.category === 'integration' || m.category === 'advanced').length }
    ],
    [domainModules]
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (settings.reducedMotion || settings.lowResourceMode || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    let cancelled = false;
    let revert: (() => void) | undefined;
    void import('gsap').then(({ gsap }) => {
      if (cancelled || !rootRef.current) return;
      const ctx = gsap.context(() => {
        gsap.from('.sx-stagger', {
          y: 12,
          opacity: 0,
          duration: 0.42,
          stagger: 0.055,
          ease: 'power2.out',
          clearProps: 'transform,opacity'
        });
      }, el);
      revert = () => ctx.revert();
    });
    return () => {
      cancelled = true;
      revert?.();
    };
  }, [settings.reducedMotion, settings.lowResourceMode]);

  return (
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <section className="sx-hero sx-stagger" aria-label="Workspace overview">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="sx-eyebrow">Local-First Study Desk</span>
            <Badge tone={activeEngine === 'sqlite-wasm' ? 'success' : 'neutral'}>{engineLabel}</Badge>
          </div>
          <h1 className="sx-display" style={{ margin: 0, fontSize: 'clamp(2.1rem, 3.6vw, 3rem)', color: 'var(--sx-text-primary)' }}>
            {t('home.title')}
          </h1>
          <p style={{ margin: 0, maxWidth: '58ch', color: 'var(--sx-text-secondary)', fontSize: '0.96rem', lineHeight: 1.6 }}>
            Zero-cost, offline-first study OS across exams, CBT mocks, FSRS revision, formulas, Focus Shield, notes, and optional AI — real local state with zero fabricated analytics.
          </p>
          <div className="sx-action-rail" style={{ paddingTop: 4 }}>
            <Button variant="primary" onClick={() => setRoute(lastContinuation?.route ?? 'study')}>
              {lastContinuation ? `Resume ${lastContinuation.label}` : 'Open Study Hub'} <ArrowRight size={15} />
            </Button>
            <Button onClick={() => openSettings('backup')}>
              <HardDrive size={15} strokeWidth={1.75} /> {t('home.action.backup')}
            </Button>
            <Button onClick={() => setCommandOpen(true)}>
              <Search size={15} strokeWidth={1.75} /> {t('home.action.command')} <Kbd>Ctrl+K</Kbd>
            </Button>
          </div>
        </div>

        <div className="sx-hero-figure-wrap">
          <HairlineFigure label="Interactive isometric stack representing local storage, schemas, and study workspace" />
        </div>
      </section>

      <section aria-label="Live runtime status" className="sx-telemetry-strip sx-stagger">
        <div className="sx-telemetry-cell">
          <span className="sx-telemetry-label"><Database size={13} strokeWidth={1.75} /> {t('home.storageEngine')}</span>
          <div className="sx-telemetry-value">{engineLabel}</div>
          <span className="sx-telemetry-sub">Single source of truth{fallbackReason ? ` · ${fallbackReason}` : ' (no dual-write)'}.</span>
        </div>

        <div className="sx-telemetry-cell">
          <span className="sx-telemetry-label"><Layers size={13} strokeWidth={1.75} /> {t('home.modulesEnabled')}</span>
          <div className="sx-telemetry-value sx-tabular">
            <CountUpMetric value={enabledCount} />
            <span style={{ color: 'var(--sx-text-muted)', fontWeight: 400 }}>/ {MODULE_MANIFESTS.length}</span>
          </div>
          <span className="sx-telemetry-sub">{implementedCount} / {MODULE_MANIFESTS.length} web modules live.</span>
        </div>

        <div className="sx-telemetry-cell">
          <span className="sx-telemetry-label">{isOnline ? <Wifi size={13} strokeWidth={1.75} /> : <WifiOff size={13} strokeWidth={1.75} />} {t('home.networkStatus')}</span>
          <div className="sx-telemetry-value">
            <span>{isOnline ? t('status.online') : 'Offline'}</span>
            <Badge tone={isOnline ? 'success' : 'info'}>{isOnline ? 'Ready' : 'Local'}</Badge>
          </div>
          <span className="sx-telemetry-sub">Persistence works identically offline.</span>
        </div>

        <div className="sx-telemetry-cell">
          <span className="sx-telemetry-label"><ShieldCheck size={13} strokeWidth={1.75} /> Last Backup</span>
          <div className="sx-telemetry-value" style={{ fontSize: '0.95rem' }}>
            {lastBackupAt ? new Date(lastBackupAt).toLocaleDateString() : 'Never exported'}
          </div>
          <span className="sx-telemetry-sub sx-tabular">
            {storageEstimate
              ? `${storageEstimate.recordCounts.entity_records} records · ${storageEstimate.recordCounts.app_settings} prefs`
              : 'Measuring local records…'}
          </span>
        </div>
      </section>

      <section aria-label="Core actions" className="sx-stagger" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="sx-eyebrow">{t('home.quickActions')}</div>
        <div className="sx-action-rail">
          <Button size="sm" onClick={() => setRoute('study')}><Layers size={14} strokeWidth={1.75} /> Study Hub</Button>
          <Button size="sm" onClick={() => setRoute('practice')}><FileQuestion size={14} strokeWidth={1.75} /> Practice &amp; CBT</Button>
          <Button size="sm" onClick={() => setRoute('mastery')}><Network size={14} strokeWidth={1.75} /> Mastery &amp; Graph</Button>
          <Button size="sm" onClick={() => setRoute('focus')}><Shield size={14} strokeWidth={1.75} /> Focus Shield</Button>
          <Button size="sm" onClick={() => setRoute('library')}><BookMarked size={14} strokeWidth={1.75} /> Library &amp; Sync</Button>
          <Button size="sm" onClick={() => openSettings('general')}><Settings size={14} strokeWidth={1.75} /> {t('home.action.settings')}</Button>
          <Button size="sm" onClick={() => openManual()}><HelpCircle size={14} strokeWidth={1.75} /> {t('home.action.manual')}</Button>
          <Button size="sm" onClick={() => void replayOnboarding()}><RotateCcw size={14} strokeWidth={1.75} /> {t('home.action.onboarding')}</Button>
        </div>
      </section>

      <section aria-label="Active Modules" className="sx-stagger" style={{ paddingTop: 22, borderTop: '1px solid var(--sx-border-hairline)', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="sx-eyebrow">Live Workspace Directory</span>
            <h2 className="sx-display" style={{ margin: 0, fontSize: '1.4rem', fontWeight: 500 }}>All Study Modules (Phases 1–9 Web Core)</h2>
            <p style={{ margin: 0, maxWidth: '66ch', fontSize: '0.875rem', color: 'var(--sx-text-secondary)' }}>
              Click any module card to launch it directly. Disable unused modules inside Settings to trim navigation and skip loading chunks. Native desktop/mobile packaging (P11A/P11B) stays deferred until toolchains are installed.
            </p>
          </div>
          <Button size="sm" onClick={() => openSettings('advanced')}>Manage Modules</Button>
        </div>

        <AnimatedTabs items={tabItems} active={moduleTab} onChange={setModuleTab} layoutGroup="home-modules" ariaLabel="Filter modules by domain" />

        <div ref={gridRef} className="sx-module-grid">
          {visibleModules.map((m) => {
            const targetRoute = MODULE_ROUTE[m.id] ?? 'home';
            const enabled = moduleStates[m.id] !== false;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => enabled && setRoute(targetRoute)}
                disabled={!enabled}
                style={{ all: 'unset', cursor: enabled ? 'pointer' : 'not-allowed', opacity: enabled ? 1 : 0.55, display: 'block', textAlign: 'left' }}
              >
                <SpotlightCard padding={14} style={{ background: 'var(--sx-bg-surface)', height: '100%', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--sx-text-primary)', letterSpacing: '-0.01em' }}>{m.name}</span>
                    <Badge tone={enabled ? 'success' : 'neutral'}>{enabled ? 'Live' : 'Off'}</Badge>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--sx-text-secondary)', lineHeight: 1.5 }}>{m.description}</p>
                </SpotlightCard>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
