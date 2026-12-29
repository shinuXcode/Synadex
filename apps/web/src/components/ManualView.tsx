import { useMemo, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { MANUAL_SECTIONS, searchManualSections } from '@synadex/shared';
import { Badge, Button, Card, Input, PageIconFrame, StateEmpty } from '@synadex/ui';
import { useAppStore } from '../store';

export function ManualView() {
  const manualAnchor = useAppStore((s) => s.manualAnchor);
  const openManual = useAppStore((s) => s.openManual);
  const [query, setQuery] = useState('');
  const [navRef] = useAutoAnimate<HTMLElement>();

  const filtered = useMemo(() => searchManualSections(query), [query]);
  const selectedIdx = Math.max(
    0,
    filtered.findIndex((s) => s.id === manualAnchor || s.anchor === manualAnchor)
  );
  const selected = filtered[selectedIdx] ?? filtered[0] ?? null;
  const prevSection = selectedIdx > 0 ? filtered[selectedIdx - 1] : null;
  const nextSection = selectedIdx < filtered.length - 1 ? filtered[selectedIdx + 1] : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <PageIconFrame>
          <BookOpen size={20} strokeWidth={1.75} />
        </PageIconFrame>
        <div>
          <span className="sx-eyebrow">Reference · Bundled Locally</span>
          <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
            Offline User Manual
          </h1>
          <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.9rem' }}>
            All {MANUAL_SECTIONS.length} required topics bundled locally for zero-network reading.
          </p>
        </div>
      </header>

      <Input
        aria-label="Search user manual"
        placeholder="Search manual topics (e.g. backup, offline, shortcuts, focus, snotee)…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {filtered.length === 0 ? (
        <StateEmpty
          title="No matching manual sections"
          description="Try another keyword such as backup, offline, accessibility, or privacy."
          actionLabel="Clear search"
          onAction={() => setQuery('')}
        />
      ) : (
        <div className="sx-settings-layout">
          <nav ref={navRef} aria-label="Manual topics" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {filtered.map((section, idx) => {
              const active = selected?.id === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  className="sx-nav-btn"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => openManual(section.id)}
                  style={{
                    background: active ? 'var(--sx-bg-elevated)' : undefined,
                    borderColor: active ? 'var(--sx-border-subtle)' : undefined
                  }}
                >
                  <span className="sx-mono sx-tabular" style={{ fontSize: '0.6875rem', color: active ? 'var(--sx-accent-primary)' : 'var(--sx-text-muted)', minWidth: 20 }}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {section.title}
                  </span>
                </button>
              );
            })}
          </nav>

          {selected && (
            <Card padding={28}>
              <article className="sx-prose">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', paddingBottom: 14, marginBottom: 18, borderBottom: '1px solid var(--sx-border-hairline)' }}>
                  <h2 className="sx-display" style={{ margin: 0, fontSize: '1.65rem', fontWeight: 500 }}>{selected.title}</h2>
                  <Badge tone={selected.phaseAvailable === 'Phase 1' ? 'success' : 'info'}>
                    {selected.phaseAvailable}
                  </Badge>
                </div>
                <p style={{ margin: '0 0 18px', color: 'var(--sx-text-secondary)', fontSize: '0.96rem', lineHeight: 1.6 }}>
                  {selected.summary}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {selected.content.map((p, i) => (
                    <p key={i} style={{ margin: 0 }}>{p}</p>
                  ))}
                </div>
                <div
                  style={{
                    marginTop: 28,
                    paddingTop: 14,
                    borderTop: '1px solid var(--sx-border-hairline)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap'
                  }}
                >
                  <span className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                    anchor: {selected.anchor}
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {prevSection && (
                      <Button size="sm" variant="ghost" onClick={() => openManual(prevSection.id)}>
                        <ArrowLeft size={14} /> Previous
                      </Button>
                    )}
                    {nextSection && (
                      <Button size="sm" onClick={() => openManual(nextSection.id)}>
                        Next <ArrowRight size={14} />
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
