import React, { useEffect, useMemo, useState } from 'react';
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
  Network,
  Search,
  Settings,
  Shield,
  Sparkles,
  SunMoon
} from 'lucide-react';
import { buildCommandIndex, searchCommandIndex, type CommandItem } from '@synadex/core';
import { Badge, Dialog, Input, Kbd } from '@synadex/ui';
import { useAppStore } from '../store';

function getCommandIcon(item: CommandItem) {
  const a = item.actionId;
  if (a === 'nav:home') return Home;
  if (a === 'nav:study') return Layers;
  if (a === 'nav:practice') return FileQuestion;
  if (a === 'nav:mastery') return Network;
  if (a === 'nav:focus') return Shield;
  if (a === 'nav:library') return BookMarked;
  if (a === 'nav:assistant') return Sparkles;
  if (a === 'nav:ecosystem') return Compass;
  if (a === 'nav:advanced') return FlaskConical;
  if (a === 'nav:manual' || a.startsWith('manual:')) return BookOpen;
  if (a === 'nav:about') return Info;
  if (a === 'action:notifications') return Bell;
  if (a === 'action:toggle-theme') return SunMoon;
  if (a.startsWith('settings:')) return Settings;
  return Search;
}

export function CommandPalette() {
  const open = useAppStore((s) => s.commandOpen);
  const setOpen = useAppStore((s) => s.setCommandOpen);
  const setRoute = useAppStore((s) => s.setRoute);
  const openSettings = useAppStore((s) => s.openSettings);
  const openManual = useAppStore((s) => s.openManual);
  const replayOnboarding = useAppStore((s) => s.replayOnboarding);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const notifyToast = useAppStore((s) => s.notifyToast);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const index = useMemo(() => buildCommandIndex(), []);
  const results = useMemo(() => searchCommandIndex(index, query, 24), [index, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useAppStore.getState().commandOpen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  const execute = (item: CommandItem) => {
    setOpen(false);
    setQuery('');
    const a = item.actionId;
    if (a === 'nav:home') return setRoute('home');
    if (a === 'nav:study') return setRoute('study');
    if (a === 'nav:practice') return setRoute('practice');
    if (a === 'nav:mastery') return setRoute('mastery');
    if (a === 'nav:focus') return setRoute('focus');
    if (a === 'nav:library') return setRoute('library');
    if (a === 'nav:assistant') return setRoute('assistant');
    if (a === 'nav:ecosystem') return setRoute('ecosystem');
    if (a === 'nav:advanced') return setRoute('advanced');
    if (a === 'nav:manual') return openManual();
    if (a === 'nav:about') return setRoute('about');
    if (a === 'action:onboarding') return void replayOnboarding();
    if (a === 'action:notifications') return setNotificationsOpen(true);
    if (a === 'action:toggle-theme') {
      const next = settings.theme === 'light' ? 'dark' : 'light';
      return void updateSettings({ theme: next, highContrast: false });
    }
    if (a.startsWith('settings:')) return openSettings(a.replace('settings:', ''));
    if (a.startsWith('manual:')) return openManual(a.replace('manual:', ''));
    if (a.startsWith('module-planned:')) {
      notifyToast(`${item.title} is scheduled in the approved roadmap and not active yet.`, 'error');
      return openSettings('advanced');
    }
    if (a.startsWith('module:')) {
      const id = a.replace('module:', '');
      if (id === 'settings') return openSettings('general');
      if (id === 'help-manual') return openManual();
      if (id === 'onboarding') return void replayOnboarding();
      return setRoute('home');
    }
  };

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      const target = results[selectedIndex] ?? results[0];
      if (target) {
        e.preventDefault();
        execute(target);
      }
    }
  };

  return (
    <Dialog open={open} title="Search & Command Center" onClose={() => setOpen(false)} maxWidth={620}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onInputKeyDown}
          placeholder="Search commands, settings, offline manual, modules…"
          aria-label="Search commands"
        />
        <div
          role="listbox"
          aria-label="Command results"
          style={{ display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 360, overflowY: 'auto' }}
        >
          {results.length === 0 ? (
            <p style={{ margin: '20px 0', textAlign: 'center', color: 'var(--sx-text-secondary)', fontSize: '0.875rem' }}>
              No matching commands or sections.
            </p>
          ) : (
            results.map((item, idx) => {
              const Icon = getCommandIcon(item);
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="sx-cmd-item"
                  onClick={() => execute(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <Icon size={15} strokeWidth={isSelected ? 2.1 : 1.65} style={{ flexShrink: 0, color: isSelected ? 'var(--sx-accent-primary)' : 'var(--sx-text-muted)' }} />
                    <span style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.875rem', fontWeight: 500 }}>{item.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--sx-text-secondary)' }}>{item.subtitle}</div>
                    </span>
                  </span>
                  <Badge tone={isSelected ? 'accent' : 'neutral'}>{item.group}</Badge>
                </button>
              );
            })
          )}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 10,
            borderTop: '1px solid var(--sx-border-hairline)',
            fontSize: '0.75rem',
            color: 'var(--sx-text-muted)',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <span style={{ display: 'inline-flex', gap: 12 }}>
            <span><Kbd>↑↓</Kbd> Navigate</span>
            <span><Kbd>Enter</Kbd> Run</span>
            <span><Kbd>Esc</Kbd> Close</span>
          </span>
          <span className="sx-tabular sx-mono">
            {results.length === 1 ? '1 result' : `${results.length} results`}
          </span>
        </div>
      </div>
    </Dialog>
  );
}
