import { useEffect, useMemo, useState } from 'react';
import { FlaskConical, Play, Pause, RotateCcw, Plus, Trash2, ShieldAlert } from 'lucide-react';
import { parseFilterListRules, traceBinarySearch, traceBubbleSort } from '@synadex/core';
import { AnimatedTabs, Badge, Button, Card, Input, PageIconFrame, Select, StateError, StateSuccess, Switch } from '@synadex/ui';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

interface AutomationRule {
  name: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
}

const STARTER_RULES: AutomationRule[] = [
  { name: 'Backup Reminder', trigger: 'Every Sunday', condition: 'last_backup > 7d', action: 'Show local notification', enabled: true },
  { name: 'Mistake Review Prompt', trigger: 'Mock submitted', condition: 'mistakes > 0', action: 'Queue unresolved retry', enabled: true },
  { name: 'Low Energy Rest', trigger: 'Reflection saved', condition: 'energy == Low', action: 'Suggest 10 min break', enabled: false }
];

export function AdvancedView() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const setContinuation = useAppStore((s) => s.setContinuation);
  const capabilities = useAppStore((s) => s.capabilities);

  const rules = useEntityCollection<AutomationRule>('automations', false);
  const metaCol = useEntityCollection<{ killSwitch: boolean; logs: string[] }>('automation_meta', false);
  const [tab, setTab] = useState<'sims' | 'coding' | 'auto' | 'packs' | 'filters'>('sims');
  const [simKind, setSimKind] = useState<'projectile' | 'pendulum'>('projectile');
  const [pendLen, setPendLen] = useState(1.5);

  // Interactive Physics Simulation (Projectile Motion — deterministic analytical trajectory!)
  const [v0, setV0] = useState(25);
  const [angleDeg, setAngleDeg] = useState(45);
  const [simPlaying, setSimPlaying] = useState(false);
  const [simT, setSimT] = useState(0);

  const g = 9.81;
  const rad = (angleDeg * Math.PI) / 180;
  const tFlight = (2 * v0 * Math.sin(rad)) / g;
  const range = (v0 * v0 * Math.sin(2 * rad)) / g;
  const maxH = (v0 * v0 * Math.sin(rad) ** 2) / (2 * g);

  useEffect(() => {
    void setContinuation({ route: 'advanced', label: 'Advanced Lab', detail: `Tab: ${tab}` });
  }, [tab, setContinuation]);

  useEffect(() => {
    if (!simPlaying) return;
    const id = window.setInterval(() => {
      setSimT((prev) => {
        const next = prev + 0.08;
        if (next >= tFlight) {
          setSimPlaying(false);
          return tFlight;
        }
        return next;
      });
    }, 40);
    return () => window.clearInterval(id);
  }, [simPlaying, tFlight]);

  // Safe Coding Tracer (zero eval()!)
  const [algo, setAlgo] = useState<'binary' | 'bubble'>('binary');
  const [algoTarget, setAlgoTarget] = useState('23');
  const [traceIdx, setTraceIdx] = useState(0);
  const traceSteps = useMemo(
    () => (algo === 'binary' ? traceBinarySearch([3, 8, 12, 17, 23, 31, 42, 56], Number(algoTarget) || 0) : traceBubbleSort([42, 12, 31, 8, 23])),
    [algo, algoTarget]
  );
  const activeStep = traceSteps[Math.min(traceIdx, traceSteps.length - 1)]!;

  // Automation Kill Switch & Rule Builder (persisted in local DB!)
  const meta = metaCol.items[0]?.data ?? { killSwitch: false, logs: [] };
  const killSwitch = meta.killSwitch;
  const setKillSwitch = (v: boolean) => void metaCol.upsert({ ...meta, killSwitch: v }, 'main-auto');
  const [rName, setRName] = useState('');
  const [rWhen, setRWhen] = useState('On Mock Submitted');
  const [rIf, setRIf] = useState('accuracy < 60%');
  const [rThen, setRThen] = useState('Add revision reminder');
  const [dryRunLog, setDryRunLog] = useState<string | null>(null);

  // Filter-list parser & Plugin manifest validator
  const [filterText, setFilterText] = useState('||youtube.com^\n||instagram.com^\n0.0.0.0 reddit.com\n! comment');
  const parsedFilters = useMemo(() => parseFilterListRules(filterText), [filterText]);

  const [manifestJson, setManifestJson] = useState('{"id":"sample-plugin","version":"1.0.0","permissions":["read:notes"],"signed":false}');
  const manifestCheck = useMemo(() => {
    try {
      const m = JSON.parse(manifestJson) as { id?: string; permissions?: string[]; signed?: boolean };
      if (!m.signed) return { ok: false, msg: 'Rejected: unsigned plugin manifest.' };
      if ((m.permissions ?? []).some((p) => p.includes('network') || p.includes('fs'))) {
        return { ok: false, msg: 'Rejected: excessive permission scope.' };
      }
      return { ok: true, msg: `Manifest valid: ${m.id}` };
    } catch {
      return { ok: false, msg: 'Invalid JSON manifest.' };
    }
  }, [manifestJson]);

  const curX = v0 * Math.cos(rad) * simT;
  const curY = Math.max(0, v0 * Math.sin(rad) * simT - 0.5 * g * simT * simT);
  const scaleX = 280 / Math.max(10, range * 1.1);
  const scaleY = 120 / Math.max(5, maxH * 1.2);
  const curvePts = Array.from({ length: 41 }, (_, i) => {
    const t = (tFlight * i) / 40;
    const x = 20 + v0 * Math.cos(rad) * t * scaleX;
    const y = 148 - Math.max(0, v0 * Math.sin(rad) * t - 0.5 * g * t * t) * scaleY;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <FlaskConical size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 9 · Simulations, Code, Rules &amp; Extensions</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Advanced Lab
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.9rem' }}>
              Deterministic physics sim, safe non-eval algorithm tracer, WHEN → IF → THEN rules with kill switch, filter parser &amp; plugin gate.
            </p>
          </div>
        </div>
        <Badge tone={capabilities.graphicsTier === 2 ? 'success' : 'neutral'}>
          GPU Tier {capabilities.graphicsTier} (2D Default)
        </Badge>
      </header>

      <AnimatedTabs
        layoutGroup="adv-tabs"
        ariaLabel="Advanced lab sections"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'sims', label: 'Simulations' },
          { id: 'coding', label: 'Coding Tracer' },
          { id: 'auto', label: 'Automation', count: rules.items.length },
          { id: 'packs', label: 'Plugins & Packs' },
          { id: 'filters', label: 'Filter Parser' }
        ]}
      />

      {tab === 'sims' && (
        <Card padding={20}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Select aria-label="Simulation model" value={simKind} onChange={(e) => { setSimKind(e.target.value as 'projectile' | 'pendulum'); setSimT(0); setSimPlaying(false); }}>
                <option value="projectile">Projectile Motion (2D)</option>
                <option value="pendulum">Simple Pendulum (SHM)</option>
              </Select>
            </div>
            <div className="sx-mono" style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
              {simKind === 'projectile'
                ? `Range: ${range.toFixed(1)} m · Max H: ${maxH.toFixed(1)} m · T: ${tFlight.toFixed(2)} s`
                : `Period T = ${(2 * Math.PI * Math.sqrt(pendLen / g)).toFixed(2)} s · L = ${pendLen.toFixed(2)} m`}
            </div>
          </div>
          {simKind === 'projectile' ? (
            <>
              <svg viewBox="0 0 320 165" style={{ width: '100%', maxHeight: 260, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                <line x1="20" y1="148" x2="305" y2="148" stroke="var(--sx-border-strong)" strokeWidth="1" />
                <polyline points={curvePts} fill="none" stroke="var(--sx-accent-secondary)" strokeWidth="1.6" strokeDasharray="3 3" />
                <circle cx={20 + curX * scaleX} cy={148 - curY * scaleY} r="5" fill="var(--sx-accent-primary)" />
              </svg>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
                <label style={{ fontSize: '0.8rem' }}>Speed v₀ ({v0} m/s)<br /><input type="range" min={10} max={50} value={v0} onChange={(e) => { setV0(Number(e.target.value)); setSimT(0); }} /></label>
                <label style={{ fontSize: '0.8rem' }}>Angle θ ({angleDeg}°)<br /><input type="range" min={15} max={80} value={angleDeg} onChange={(e) => { setAngleDeg(Number(e.target.value)); setSimT(0); }} /></label>
                <Button size="sm" variant="primary" onClick={() => setSimPlaying((p) => !p)}>{simPlaying ? <><Pause size={14} strokeWidth={1.75} /> Pause</> : <><Play size={14} strokeWidth={1.75} /> Run</>}</Button>
                <Button size="sm" variant="ghost" onClick={() => { setSimPlaying(false); setSimT(0); }}><RotateCcw size={14} strokeWidth={1.75} /> Reset</Button>
              </div>
            </>
          ) : (
            <>
              <svg viewBox="0 0 320 165" style={{ width: '100%', maxHeight: 260, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                <line x1="120" y1="22" x2="200" y2="22" stroke="var(--sx-border-strong)" strokeWidth="2" />
                {(() => {
                  const omega = Math.sqrt(g / pendLen);
                  const theta = 0.45 * Math.cos(omega * simT);
                  const px = 160 + Math.sin(theta) * (pendLen * 44);
                  const py = 22 + Math.cos(theta) * (pendLen * 44);
                  return (
                    <>
                      <line x1="160" y1="22" x2={px} y2={py} stroke="var(--sx-accent-secondary)" strokeWidth="2" />
                      <circle cx={px} cy={py} r="8" fill="var(--sx-accent-primary)" />
                    </>
                  );
                })()}
              </svg>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
                <label style={{ fontSize: '0.8rem' }}>Length L ({pendLen.toFixed(1)} m)<br /><input type="range" min={0.5} max={2.8} step={0.1} value={pendLen} onChange={(e) => { setPendLen(Number(e.target.value)); setSimT(0); }} /></label>
                <Button size="sm" variant="primary" onClick={() => setSimPlaying((p) => !p)}>{simPlaying ? <><Pause size={14} strokeWidth={1.75} /> Pause</> : <><Play size={14} strokeWidth={1.75} /> Run</>}</Button>
                <Button size="sm" variant="ghost" onClick={() => { setSimPlaying(false); setSimT(0); }}><RotateCcw size={14} strokeWidth={1.75} /> Reset</Button>
              </div>
            </>
          )}
          <p style={{ margin: '10px 0 0', fontSize: '0.76rem', color: 'var(--sx-text-muted)' }}>
            3D simulations (Three.js) remain strictly lazy/disabled on Tier 0–1 devices; 2D vector physics runs deterministically at 60 fps everywhere.
          </p>
        </Card>
      )}

      {tab === 'coding' && (
        <Card padding={20}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}>
            <Select aria-label="Algorithm" value={algo} onChange={(e) => { setAlgo(e.target.value as 'binary' | 'bubble'); setTraceIdx(0); }}>
              <option value="binary">Binary Search — O(log n)</option>
              <option value="bubble">Bubble Sort — O(n²)</option>
            </Select>
            {algo === 'binary' && (
              <Input aria-label="Search target" type="number" value={algoTarget} onChange={(e) => { setAlgoTarget(e.target.value); setTraceIdx(0); }} style={{ width: 96 }} />
            )}
            <Badge tone="success">Safe Dry-Run (Zero eval)</Badge>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {activeStep.array.map((v, i) => (
              <div
                key={i}
                className="sx-mono sx-tabular"
                style={{
                  minWidth: 40,
                  padding: '10px 8px',
                  textAlign: 'center',
                  borderRadius: 'var(--sx-radius-sm)',
                  border: `1px solid ${activeStep.highlight.includes(i) ? 'var(--sx-accent-primary)' : 'var(--sx-border-subtle)'}`,
                  background: activeStep.highlight.includes(i) ? 'var(--sx-accent-soft)' : 'var(--sx-bg-canvas)',
                  fontWeight: 600
                }}
              >
                {v}
              </div>
            ))}
          </div>
          <div style={{ fontSize: '0.88rem', marginBottom: 12 }}>
            <strong>Step {activeStep.step}/{traceSteps.length}: {activeStep.label}</strong> — <span style={{ color: 'var(--sx-text-secondary)' }}>{activeStep.note}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button size="sm" disabled={traceIdx === 0} onClick={() => setTraceIdx((i) => i - 1)}>Prev</Button>
            <Button size="sm" variant="primary" disabled={traceIdx >= traceSteps.length - 1} onClick={() => setTraceIdx((i) => i + 1)}>Next Step</Button>
            <Button size="sm" variant="ghost" onClick={() => setTraceIdx(0)}>Reset</Button>
          </div>
        </Card>
      )}

      {tab === 'auto' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16} style={{ borderColor: killSwitch ? 'var(--sx-status-danger)' : undefined }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={16} style={{ color: killSwitch ? 'var(--sx-status-danger)' : 'var(--sx-text-secondary)' }} />
                <strong>Global Automation Kill Switch</strong>
              </div>
              <Switch label="Halt all automation rules" checked={killSwitch} onChange={setKillSwitch} />
            </div>
          </Card>

          <Card padding={16}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <Input aria-label="Rule name" placeholder="Rule name" value={rName} onChange={(e) => setRName(e.target.value)} />
              <Input aria-label="WHEN trigger" placeholder="WHEN…" value={rWhen} onChange={(e) => setRWhen(e.target.value)} />
              <Input aria-label="IF condition" placeholder="IF…" value={rIf} onChange={(e) => setRIf(e.target.value)} />
              <Input aria-label="THEN action" placeholder="THEN…" value={rThen} onChange={(e) => setRThen(e.target.value)} />
              <Button variant="primary" size="sm" onClick={() => { if (rName.trim()) { void rules.upsert({ name: rName.trim(), trigger: rWhen, condition: rIf, action: rThen, enabled: true }); setRName(''); } }}>
                <Plus size={14} /> Add Rule
              </Button>
            </div>
            {dryRunLog && <div style={{ marginTop: 10 }}><StateSuccess message={dryRunLog} onDismiss={() => setDryRunLog(null)} /></div>}
          </Card>

          {[...STARTER_RULES.map((r, i) => ({ id: `starter-${i}`, data: r, isStarter: true })), ...rules.items.map((r) => ({ id: r.id, data: r.data, isStarter: false }))].map((r) => (
            <Card key={r.id} padding={14}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <strong>{r.data.name}</strong>
                  <div className="sx-mono" style={{ fontSize: '0.73rem', color: 'var(--sx-text-muted)' }}>
                    WHEN {r.data.trigger} → IF {r.data.condition} → THEN {r.data.action}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button size="sm" onClick={() => {
                    const msg = killSwitch
                      ? `BLOCKED by Global Kill Switch (0 mutations): ${r.data.name}`
                      : `DRY-RUN "${r.data.name}": would run "${r.data.action}" (0 DB mutations).`;
                    setDryRunLog(msg);
                    void metaCol.upsert({ ...meta, logs: [`${new Date().toLocaleTimeString()} · ${msg}`, ...meta.logs].slice(0, 8) }, 'main-auto');
                  }}>
                    Dry-Run
                  </Button>
                  {!r.isStarter && (
                    <>
                      <Switch label={`Enable ${r.data.name}`} checked={r.data.enabled} onChange={(v) => void rules.upsert({ ...r.data, enabled: v }, r.id)} />
                      <Button size="sm" variant="ghost" aria-label="Delete rule" onClick={() => void rules.remove(r.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'packs' && (
        <Card padding={20}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Plugin Manifest Permission Gate (Rejects Unsigned / Excessive Scopes)</div>
          <textarea
            aria-label="Plugin manifest JSON"
            rows={4}
            value={manifestJson}
            onChange={(e) => setManifestJson(e.target.value)}
            className="sx-input sx-mono"
            style={{ padding: 12, fontSize: '0.8rem', minHeight: 100 }}
          />
          <div style={{ marginTop: 10 }}>
            {manifestCheck.ok ? <StateSuccess message={manifestCheck.msg} /> : <StateError title="Plugin Gate Blocked" detail={manifestCheck.msg} />}
          </div>
          <div style={{ marginTop: 14 }}>
            <Button size="sm" onClick={() => notifyToast('Use Settings → Backup to export/import signed checksum .synadex-pack bundles safely.', 'success')}>
              Export .synadex-pack Guide
            </Button>
          </div>
        </Card>
      )}

      {tab === 'filters' && (
        <Card padding={20}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Local Distraction Filter-List Parser (ABP / Hosts — Zero TLS MITM)</div>
          <textarea
            aria-label="Filter list text"
            rows={5}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            className="sx-input sx-mono"
            style={{ padding: 12, fontSize: '0.8rem', minHeight: 120 }}
          />
          <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Badge tone="success">{parsedFilters.domains.length} domains parsed</Badge>
            <Badge>{parsedFilters.skipped} skipped</Badge>
            {parsedFilters.domains.map((d) => <Badge key={d} tone="accent">{d}</Badge>)}
          </div>
        </Card>
      )}
    </div>
  );
}
