import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  FlaskConical,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  StepForward,
  Trash2,
  Upload
} from 'lucide-react';
import { createEmptyCard } from 'ts-fsrs';
import { parseFilterListRules, traceBinarySearch, traceBubbleSort } from '@synadex/core';
import {
  buildTruthTable,
  CODING_CHALLENGES,
  computeBohrShells,
  computeComplexityRows,
  computeHardyWeinberg,
  computeLogisticGrowth,
  computeProjectile,
  computeQuadratic,
  computeRcCharging,
  computeRegularPolygon,
  computeThinLens,
  createSignedPack,
  DEBUGGING_CHECKLIST,
  getFlowchartSteps,
  PACK_ALLOWED_SCOPES,
  PACK_TYPES,
  PLUGIN_ALLOWED_PERMISSIONS,
  PLUGIN_TYPES,
  PSEUDOCODE_LIBRARY,
  SIM_DOMAINS,
  STARTER_AUTOMATION_RULES,
  validatePluginManifest,
  verifyAndParsePack,
  VSEPR_SHAPES,
  type LogicOp,
  type PackPermissionScope,
  type PluginManifestRecord,
  type SimDomainId,
  type StarterAutomationRule,
  type SynadexPackBundle,
  type SynadexPackPayload,
  type SynadexPackType
} from '@synadex/core/phase9';
import { sha256Hex } from '@synadex/sync';
import {
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Input,
  PageIconFrame,
  Select,
  StateError,
  StateLoading,
  StateSuccess,
  Switch
} from '@synadex/ui';
import { useEntityCollection, useEntityWriter } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

const LazyKnowledgeGraph3D = lazy(() => import('../components/KnowledgeGraph3DPanel'));

export function AdvancedView() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const setContinuation = useAppStore((s) => s.setContinuation);
  const capabilities = useAppStore((s) => s.capabilities);

  const rules = useEntityCollection<StarterAutomationRule>('automations', false);
  const metaCol = useEntityCollection<{
    killSwitch: boolean;
    logs: string[];
    starterOverrides?: Record<number, { enabled?: boolean; permissionGranted?: boolean }>;
  }>('automation_meta', false);
  const codingProgressCol = useEntityCollection<{ debugChecked: Record<string, boolean>; solvedChallenges: Record<string, boolean> }>('coding_progress', false);
  const pluginsCol = useEntityCollection<PluginManifestRecord>('plugins', false);
  const notesCol = useEntityCollection<{ title: string; body: string; tags: string; sha256: string }>('notes', false);
  const flashcardsCol = useEntityCollection<{ deck: string; front: string; back: string; kind?: string; fsrsState?: unknown }>('flashcards', false);
  const tasksCol = useEntityCollection<{ title: string; subject: string; dueDate?: string; completed?: boolean; estimatedMinutes?: number }>('tasks', true);
  const questionsCol = useEntityCollection<{ stem: string; subject: string; answer?: string; topic?: string }>('questions', false);
  const notesWriter = useEntityWriter<{ title: string; body: string; tags: string; sha256: string }>('notes');

  const [tab, setTab] = useState<'sims' | 'coding' | 'auto' | 'packs' | 'filters'>('sims');

  // ==================== 9 SIMULATIONS + 3D KG (REQ-252, REQ-121) ====================
  const [simKind, setSimKind] = useState<SimDomainId>('projectile');
  const [simPlaying, setSimPlaying] = useState(false);
  const [simT, setSimT] = useState(0);
  const [v0, setV0] = useState(25);
  const [angleDeg, setAngleDeg] = useState(45);
  const [pendLen, setPendLen] = useState(1.5);
  const [rcR, setRcR] = useState(1000);
  const [rcC, setRcC] = useState(100);
  const [waveFreq, setWaveFreq] = useState(2);
  const [lensF, setLensF] = useState(15);
  const [lensU, setLensU] = useState(30);
  const [quadA, setQuadA] = useState(1);
  const [quadB, setQuadB] = useState(-2);
  const [quadC, setQuadC] = useState(-3);
  const [quadProbeX, setQuadProbeX] = useState(1);
  const [polySides, setPolySides] = useState(6);
  const [chemZ, setChemZ] = useState(6);
  const [bioP, setBioP] = useState(0.6);
  const [bioR, setBioR] = useState(0.8);
  const [show3dKg, setShow3dKg] = useState(false);
  const [optIn3d, setOptIn3d] = useState(false);

  const g = 9.81;
  const proj = computeProjectile(v0, angleDeg, simT, g);
  const rc = computeRcCharging(5, rcR, rcC, simT * 0.2);
  const lens = computeThinLens(lensF, lensU);
  const quad = computeQuadratic(quadA, quadB, quadC, quadProbeX);
  const poly = computeRegularPolygon(polySides, 55);
  const shells = computeBohrShells(chemZ);
  const hw = computeHardyWeinberg(bioP);

  useEffect(() => {
    void setContinuation({ route: 'advanced', label: 'Advanced Lab', detail: `Tab: ${tab}` });
  }, [tab, setContinuation]);

  useEffect(() => {
    if (!simPlaying) return;
    const id = window.setInterval(() => {
      setSimT((prev) => {
        const next = prev + 0.08;
        if (simKind === 'projectile' && next >= proj.tFlight) {
          setSimPlaying(false);
          return proj.tFlight;
        }
        return next > 12 ? 0 : next;
      });
    }, 45);
    return () => window.clearInterval(id);
  }, [simPlaying, simKind, proj.tFlight]);

  // ==================== 10 CODING WORKSPACE TOOLS (REQ-257) ====================
  const [codingSub, setCodingSub] = useState<'trace' | 'logic' | 'pseudo' | 'complexity' | 'debug' | 'challenges'>('trace');
  const [algo, setAlgo] = useState<'binary' | 'bubble'>('binary');
  const [algoTarget, setAlgoTarget] = useState('23');
  const [traceIdx, setTraceIdx] = useState(0);
  const [logicOp, setLogicOp] = useState<LogicOp>('XOR');
  const [complexN, setComplexN] = useState(1000);
  const [pseudoId, setPseudoId] = useState(PSEUDOCODE_LIBRARY[0]!.id);
  const codingProgress = codingProgressCol.items[0]?.data ?? { debugChecked: {}, solvedChallenges: {} };
  const debugChecked = codingProgress.debugChecked ?? {};
  const solvedChallenges = codingProgress.solvedChallenges ?? {};
  const toggleDebugCheck = (id: string, val: boolean) => {
    void codingProgressCol.upsert({ ...codingProgress, debugChecked: { ...debugChecked, [id]: val } }, 'main-coding');
  };
  const toggleChallengeSolved = (id: string) => {
    void codingProgressCol.upsert({ ...codingProgress, solvedChallenges: { ...solvedChallenges, [id]: !solvedChallenges[id] } }, 'main-coding');
  };
  const [hintOpen, setHintOpen] = useState<Record<string, boolean>>({});
  const [codingNote, setCodingNote] = useState('');

  const traceSteps = useMemo(
    () => (algo === 'binary' ? traceBinarySearch([3, 8, 12, 17, 23, 31, 42, 56], Number(algoTarget) || 0) : traceBubbleSort([42, 12, 31, 8, 23])),
    [algo, algoTarget]
  );
  const activeStep = traceSteps[Math.min(traceIdx, traceSteps.length - 1)]!;
  const maxArrVal = Math.max(1, ...activeStep.array);
  const truthRows = useMemo(() => buildTruthTable(logicOp), [logicOp]);
  const complexityRows = useMemo(() => computeComplexityRows(complexN), [complexN]);
  const activePseudo = PSEUDOCODE_LIBRARY.find((p) => p.id === pseudoId) ?? PSEUDOCODE_LIBRARY[0]!;
  const flowSteps = useMemo(() => getFlowchartSteps(pseudoId), [pseudoId]);

  // ==================== AUTOMATION (REQ-210 — 9 Starter Rules + Edit/Revoke/Confirm) ====================
  const meta = metaCol.items[0]?.data ?? { killSwitch: false, logs: [], starterOverrides: {} };
  const killSwitch = meta.killSwitch;
  const starterOverrides = meta.starterOverrides ?? {};
  const setKillSwitch = (v: boolean) => void metaCol.upsert({ ...meta, killSwitch: v }, 'main-auto');
  const setStarterOverride = (idx: number, patch: { enabled?: boolean; permissionGranted?: boolean }) => {
    void metaCol.upsert(
      { ...meta, starterOverrides: { ...starterOverrides, [idx]: { ...starterOverrides[idx], ...patch } } },
      'main-auto'
    );
  };
  const [rName, setRName] = useState('');
  const [rWhen, setRWhen] = useState('On Mock Submitted');
  const [rIf, setRIf] = useState('accuracy < 60%');
  const [rThen, setRThen] = useState('Add revision reminder');
  const [rPerm, setRPerm] = useState('notifications');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dryRunLog, setDryRunLog] = useState<string | null>(null);

  // ==================== SIGNED .SYNADEX-PACK + PLUGIN REGISTRY (REQ-220, REQ-260) ====================
  const [packTitle, setPackTitle] = useState('My Study Pack');
  const [packAuthor, setPackAuthor] = useState('Local Student');
  const [packType, setPackType] = useState<SynadexPackType>('workspace-package');
  const [packPass, setPackPass] = useState('');
  const [packScopes, setPackScopes] = useState<PackPermissionScope[]>(['read:notes', 'read:flashcards']);
  const [packExportJson, setPackExportJson] = useState('');
  const [packImportJson, setPackImportJson] = useState('');
  const [packVerifyPass, setPackVerifyPass] = useState('');
  const [packVerifyResult, setPackVerifyResult] = useState<{ ok: boolean; msg: string; bundle?: SynadexPackBundle } | null>(null);
  const [confirmPackImport, setConfirmPackImport] = useState(false);
  const packFileInputRef = useRef<HTMLInputElement>(null);

  const [manifestJson, setManifestJson] = useState(
    '{"id":"sample-exam-pack","name":"Sample Exam Pack","type":"exam-pack","version":"1.0.0","attribution":"MIT · Local Author","compatibility":">=0.1.0","permissions":["read:notes","register:pack"],"resourceLimits":{"maxMemoryMb":16,"maxCpuMs":200,"network":false},"signed":false}'
  );
  const manifestCheck = useMemo(() => validatePluginManifest(manifestJson), [manifestJson]);

  // ==================== FILTER PARSER (REQ-076) ====================
  const [filterText, setFilterText] = useState('||youtube.com^\n||instagram.com^\n0.0.0.0 reddit.com\n! comment');
  const parsedFilters = useMemo(() => parseFilterListRules(filterText), [filterText]);

  const handleGeneratePack = async () => {
    const payload: SynadexPackPayload = {};
    let totalRows = 0;
    if (packScopes.includes('read:notes')) {
      payload.notes = notesCol.items.slice(0, 50).map((n) => ({ title: n.data.title, body: n.data.body }));
      totalRows += payload.notes.length;
    }
    if (packScopes.includes('read:flashcards')) {
      payload.flashcards = flashcardsCol.items.slice(0, 100).map((c) => ({ deck: c.data.deck, front: c.data.front, back: c.data.back }));
      totalRows += payload.flashcards.length;
    }
    if (packScopes.includes('read:tasks')) {
      payload.tasks = tasksCol.items.slice(0, 50).map((t) => ({ title: t.data.title, subject: t.data.subject }));
      totalRows += payload.tasks.length;
    }
    if (packScopes.includes('read:questions')) {
      payload.questions = questionsCol.items.slice(0, 100).map((q) => ({ stem: q.data.stem, subject: q.data.subject, answer: q.data.answer ?? '' }));
      totalRows += payload.questions.length;
    }
    const bundle = await createSignedPack({
      title: packTitle,
      author: packAuthor,
      packType,
      description: totalRows > 0
        ? `Exported ${totalRows} real record(s) from Synadex local DB`
        : 'Empty study pack (no matching records in selected scopes)',
      permissionScope: packScopes,
      passphrase: packPass,
      payload
    });
    const text = JSON.stringify(bundle, null, 2);
    setPackExportJson(text);
    setPackImportJson(text);
    setPackPass('');
    setConfirmPackImport(false);
    notifyToast(
      bundle.signed
        ? `Generated HMAC-signed .synadex-pack (${totalRows} local rows).`
        : `Generated SHA-256 .synadex-pack (${totalRows} local rows).`,
      'success'
    );
  };

  const handleImportVerifiedPack = async () => {
    const bundle = packVerifyResult?.bundle;
    if (!bundle) return;
    let imported = 0;
    if (bundle.permissionScope.includes('read:notes') && bundle.payload.notes?.length) {
      for (const n of bundle.payload.notes) {
        const sha256 = await sha256Hex(`${n.title}\n${n.body}`);
        await notesCol.upsert({ title: n.title, body: n.body, tags: `pack:${bundle.packId}`, sha256 });
        imported++;
      }
    }
    if (bundle.permissionScope.includes('read:flashcards') && bundle.payload.flashcards?.length) {
      for (const c of bundle.payload.flashcards) {
        await flashcardsCol.upsert({ deck: c.deck || bundle.title, kind: 'qa', front: c.front, back: c.back, fsrsState: createEmptyCard() });
        imported++;
      }
    }
    if (bundle.permissionScope.includes('read:tasks') && bundle.payload.tasks?.length) {
      const today = new Date().toISOString().slice(0, 10);
      for (const t of bundle.payload.tasks) {
        await tasksCol.upsert({ title: t.title, subject: t.subject || 'General', dueDate: today, completed: false, estimatedMinutes: 30 });
        imported++;
      }
    }
    setConfirmPackImport(false);
    notifyToast(`Imported ${imported} verified record(s) from "${bundle.title}".`, 'success');
  };

  const downloadPackFile = () => {
    if (!packExportJson) return;
    const blob = new Blob([packExportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${packTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'study'}.synadex-pack.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVerifyPack = async () => {
    const res = await verifyAndParsePack(packImportJson, packVerifyPass);
    if (!res.valid) {
      setPackVerifyResult({ ok: false, msg: res.error ?? 'Verification failed.' });
      return;
    }
    setPackVerifyResult({
      ok: true,
      msg: `Verified "${res.bundle!.title}" (${res.bundle!.packType ?? 'workspace-package'}) · SHA-256 OK${res.signatureVerified ? ' · HMAC Signature Verified' : ' (unsigned checksum only)'}.`,
      bundle: res.bundle
    });
    setConfirmPackImport(false);
  };

  const saveCodingNoteToLibrary = async () => {
    if (!codingNote.trim()) return;
    const title = `Coding Note: ${activePseudo.title}`;
    const body = `${codingNote.trim()}\n\nReference (${activePseudo.complexity}):\n${activePseudo.code}`;
    const sha256 = await sha256Hex(`${title}\n${body}`);
    await notesWriter.upsert({ title, body, tags: 'coding,algorithms', sha256 });
    setCodingNote('');
    notifyToast('Saved coding note into Library Notes with SHA-256 hash.', 'success');
  };

  // Projectile plot helpers
  const pScaleX = 280 / Math.max(10, proj.range * 1.1);
  const pScaleY = 120 / Math.max(5, proj.maxH * 1.2);
  const projPts = Array.from({ length: 41 }, (_, i) => {
    const s = computeProjectile(v0, angleDeg, (proj.tFlight * i) / 40, g);
    return `${(20 + s.x * pScaleX).toFixed(1)},${(148 - s.y * pScaleY).toFixed(1)}`;
  }).join(' ');

  const canLaunch3d = capabilities.graphicsTier === 2 || (capabilities.graphicsTier === 1 && optIn3d);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <FlaskConical size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 9 · 9 Sims, 10 Coding Tools, Signed Packs &amp; 3D KG</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Advanced Lab
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.9rem' }}>
              9 analytical simulations, GPU-gated 3D KG, 10 safe coding tools, 9 automation rules, signed .synadex-pack bundles &amp; filter parser.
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
          { id: 'sims', label: 'Simulations & 3D', count: SIM_DOMAINS.length },
          { id: 'coding', label: 'Coding Workspace' },
          { id: 'auto', label: 'Automation', count: STARTER_AUTOMATION_RULES.length + rules.items.length },
          { id: 'packs', label: 'Packs & Plugins' },
          { id: 'filters', label: 'Filter Parser' }
        ]}
      />

      {/* ===================== TAB 1: 9 SIMULATIONS + GPU-GATED 3D KG ===================== */}
      {tab === 'sims' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={20}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Select
                aria-label="Simulation model"
                value={simKind}
                onChange={(e) => { setSimKind(e.target.value as SimDomainId); setSimT(0); setSimPlaying(false); }}
              >
                {SIM_DOMAINS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </Select>
              <div className="sx-mono" style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
                {simKind === 'projectile' && `Range: ${proj.range.toFixed(1)} m · Max H: ${proj.maxH.toFixed(1)} m · T: ${proj.tFlight.toFixed(2)} s`}
                {simKind === 'pendulum' && `Period T = ${(2 * Math.PI * Math.sqrt(pendLen / g)).toFixed(2)} s · L = ${pendLen.toFixed(2)} m`}
                {simKind === 'electricity' && `τ = ${(rc.tau * 1000).toFixed(1)} ms · Vc = ${rc.vCap.toFixed(2)} V · I = ${rc.currentMa.toFixed(2)} mA`}
                {simKind === 'waves' && `f = ${waveFreq.toFixed(1)} Hz · Standing wave t = ${simT.toFixed(2)} s`}
                {simKind === 'optics' && `v = ${Number.isFinite(lens.vCm) ? `${lens.vCm.toFixed(1)} cm` : '∞'} · m = ${Number.isFinite(lens.magnification) ? lens.magnification.toFixed(2) : '∞'} (${lens.nature}, ${lens.orientation})`}
                {simKind === 'math' && (Math.abs(quadA) > 1e-9 ? `Δ = ${quad.disc.toFixed(1)} · Vertex (${quad.vertexX.toFixed(2)}, ${quad.vertexY.toFixed(2)}) · Roots: ${quad.roots.length ? quad.roots.map((r) => r.toFixed(2)).join(', ') : 'None'} · f'(${quadProbeX})=${quad.slopeAtX.toFixed(2)}` : `Linear: y = ${quadB}x + ${quadC} · slope=${quadB}`)}
                {simKind === 'geometry' && `${poly.sides}-gon · Interior ${poly.interiorDeg.toFixed(1)}° · Exterior ${poly.exteriorDeg.toFixed(1)}°`}
                {simKind === 'chemistry' && `Z = ${chemZ} · Bohr Shells: [${shells.join(', ')}]`}
                {simKind === 'biology' && `p²=${hw.p2.toFixed(2)} · 2pq=${hw.twoPq.toFixed(2)} · q²=${hw.q2.toFixed(2)} · r=${bioR.toFixed(2)}`}
                {` · t=${simT.toFixed(2)}s`}
              </div>
            </div>

            {simKind === 'projectile' && (
              <>
                <svg viewBox="0 0 320 165" role="img" aria-label="2D projectile trajectory plot" style={{ width: '100%', maxHeight: 260, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <line x1="20" y1="148" x2="305" y2="148" stroke="var(--sx-border-strong)" strokeWidth="1" />
                  <polyline points={projPts} fill="none" stroke="var(--sx-accent-secondary)" strokeWidth="1.6" strokeDasharray="3 3" />
                  <circle cx={20 + proj.x * pScaleX} cy={148 - proj.y * pScaleY} r="5" fill="var(--sx-accent-primary)" />
                </svg>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
                  <label style={{ fontSize: '0.8rem' }}>Speed v₀ ({v0} m/s)<br /><input type="range" min={10} max={50} value={v0} onChange={(e) => { setV0(Number(e.target.value)); setSimT(0); }} /></label>
                  <label style={{ fontSize: '0.8rem' }}>Angle θ ({angleDeg}°)<br /><input type="range" min={15} max={80} value={angleDeg} onChange={(e) => { setAngleDeg(Number(e.target.value)); setSimT(0); }} /></label>
                </div>
              </>
            )}

            {simKind === 'pendulum' && (
              <>
                <svg viewBox="0 0 320 165" role="img" aria-label="Simple pendulum oscillation diagram" style={{ width: '100%', maxHeight: 260, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <line x1="120" y1="22" x2="200" y2="22" stroke="var(--sx-border-strong)" strokeWidth="2" />
                  {(() => {
                    const omega = Math.sqrt(g / pendLen);
                    const theta = 0.45 * Math.cos(omega * simT);
                    const px = 160 + Math.sin(theta) * (pendLen * 44);
                    const py = 22 + Math.cos(theta) * (pendLen * 44);
                    return (<><line x1="160" y1="22" x2={px} y2={py} stroke="var(--sx-accent-secondary)" strokeWidth="2" /><circle cx={px} cy={py} r="8" fill="var(--sx-accent-primary)" /></>);
                  })()}
                </svg>
                <label style={{ display: 'inline-block', marginTop: 12, fontSize: '0.8rem' }}>Length L ({pendLen.toFixed(1)} m)<br /><input type="range" min={0.5} max={2.8} step={0.1} value={pendLen} onChange={(e) => { setPendLen(Number(e.target.value)); setSimT(0); }} /></label>
              </>
            )}

            {simKind === 'electricity' && (
              <>
                <svg viewBox="0 0 320 160" role="img" aria-label="RC circuit capacitor charging curve" style={{ width: '100%', maxHeight: 240, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <line x1="25" y1="138" x2="305" y2="138" stroke="var(--sx-border-strong)" strokeWidth="1" />
                  <line x1="25" y1="20" x2="25" y2="138" stroke="var(--sx-border-strong)" strokeWidth="1" />
                  <polyline
                    fill="none"
                    stroke="var(--sx-accent-primary)"
                    strokeWidth="2"
                    points={Array.from({ length: 45 }, (_, i) => {
                      const tSec = (i / 44) * rc.tau * 5;
                      const v = computeRcCharging(5, rcR, rcC, tSec).vCap;
                      return `${(25 + (i / 44) * 275).toFixed(1)},${(138 - (v / 5) * 110).toFixed(1)}`;
                    }).join(' ')}
                  />
                  <circle cx={25 + Math.min(1, (simT * 0.2) / (rc.tau * 5)) * 275} cy={138 - (rc.vCap / 5) * 110} r="4.5" fill="var(--sx-accent-secondary)" />
                </svg>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
                  <label style={{ fontSize: '0.8rem' }}>R ({rcR} Ω)<br /><input type="range" min={200} max={5000} step={100} value={rcR} onChange={(e) => setRcR(Number(e.target.value))} /></label>
                  <label style={{ fontSize: '0.8rem' }}>C ({rcC} µF)<br /><input type="range" min={20} max={500} step={10} value={rcC} onChange={(e) => setRcC(Number(e.target.value))} /></label>
                </div>
              </>
            )}

            {simKind === 'waves' && (
              <>
                <svg viewBox="0 0 320 150" role="img" aria-label="Standing wave superposition diagram" style={{ width: '100%', maxHeight: 230, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <line x1="16" y1="75" x2="304" y2="75" stroke="var(--sx-border-subtle)" strokeWidth="1" strokeDasharray="3 3" />
                  <polyline
                    fill="none"
                    stroke="var(--sx-accent-primary)"
                    strokeWidth="2"
                    points={Array.from({ length: 65 }, (_, i) => {
                      const x = i / 64;
                      const y = Math.sin(x * Math.PI * waveFreq) * Math.cos(simT * 2.5);
                      return `${(16 + x * 288).toFixed(1)},${(75 - y * 48).toFixed(1)}`;
                    }).join(' ')}
                  />
                </svg>
                <label style={{ display: 'inline-block', marginTop: 12, fontSize: '0.8rem' }}>Harmonic Mode n ({waveFreq})<br /><input type="range" min={1} max={6} step={1} value={waveFreq} onChange={(e) => setWaveFreq(Number(e.target.value))} /></label>
              </>
            )}

            {simKind === 'optics' && (
              <>
                <svg viewBox="0 0 320 150" role="img" aria-label="Thin lens object and image diagram" style={{ width: '100%', maxHeight: 230, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <line x1="12" y1="75" x2="308" y2="75" stroke="var(--sx-border-strong)" strokeWidth="1" />
                  <line x1="160" y1="16" x2="160" y2="134" stroke="var(--sx-accent-secondary)" strokeWidth="3" />
                  <circle cx={160 - lensF * 2} cy={75} r="2.5" fill="var(--sx-text-muted)" />
                  <circle cx={160 + lensF * 2} cy={75} r="2.5" fill="var(--sx-text-muted)" />
                  <line x1={160 - Math.min(70, lensU * 2)} y1={75} x2={160 - Math.min(70, lensU * 2)} y2={42} stroke="var(--sx-accent-primary)" strokeWidth="2.5" />
                  {Number.isFinite(lens.vCm) && (
                    <line
                      x1={Math.max(20, Math.min(300, 160 + lens.vCm * 2))}
                      y1={75}
                      x2={Math.max(20, Math.min(300, 160 + lens.vCm * 2))}
                      y2={Math.max(15, Math.min(135, 75 - lens.magnification * 33))}
                      stroke="var(--sx-status-success)"
                      strokeWidth="2.5"
                    />
                  )}
                </svg>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
                  <label style={{ fontSize: '0.8rem' }}>Focal length f ({lensF} cm)<br /><input type="range" min={8} max={30} value={lensF} onChange={(e) => setLensF(Number(e.target.value))} /></label>
                  <label style={{ fontSize: '0.8rem' }}>Object dist |u| ({lensU} cm)<br /><input type="range" min={10} max={60} value={lensU} onChange={(e) => setLensU(Number(e.target.value))} /></label>
                </div>
              </>
            )}

            {simKind === 'math' && (
              <>
                <svg viewBox="0 0 320 150" role="img" aria-label="Quadratic function graph with roots and probe point" style={{ width: '100%', maxHeight: 230, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <line x1="16" y1="90" x2="304" y2="90" stroke="var(--sx-border-strong)" strokeWidth="1" />
                  <line x1="160" y1="12" x2="160" y2="140" stroke="var(--sx-border-strong)" strokeWidth="1" />
                  <polyline
                    fill="none"
                    stroke="var(--sx-accent-primary)"
                    strokeWidth="2"
                    points={Array.from({ length: 61 }, (_, i) => {
                      const x = -5 + (i / 60) * 10;
                      const y = quadA * x * x + quadB * x + quadC;
                      return `${(160 + x * 26).toFixed(1)},${Math.max(5, Math.min(145, 90 - y * 8)).toFixed(1)}`;
                    }).join(' ')}
                  />
                  {Math.abs(quadA) > 1e-9 && quad.roots.map((r, i) => (
                    <circle key={i} cx={160 + r * 26} cy={90} r="3.5" fill="var(--sx-status-success)" />
                  ))}
                  <circle cx={160 + quadProbeX * 26} cy={Math.max(5, Math.min(145, 90 - quad.yAtX * 8))} r="4" fill="var(--sx-accent-secondary)" />
                </svg>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12 }}>
                  <label style={{ fontSize: '0.8rem' }}>a ({quadA})<br /><input type="range" min={-2} max={3} step={0.5} value={quadA} onChange={(e) => setQuadA(Number(e.target.value))} /></label>
                  <label style={{ fontSize: '0.8rem' }}>b ({quadB})<br /><input type="range" min={-5} max={5} step={0.5} value={quadB} onChange={(e) => setQuadB(Number(e.target.value))} /></label>
                  <label style={{ fontSize: '0.8rem' }}>c ({quadC})<br /><input type="range" min={-5} max={5} step={0.5} value={quadC} onChange={(e) => setQuadC(Number(e.target.value))} /></label>
                  <label style={{ fontSize: '0.8rem' }}>Probe x ({quadProbeX})<br /><input type="range" min={-4} max={4} step={0.5} value={quadProbeX} onChange={(e) => setQuadProbeX(Number(e.target.value))} /></label>
                </div>
              </>
            )}

            {simKind === 'geometry' && (
              <>
                <svg viewBox="0 0 320 155" role="img" aria-label="Regular polygon geometry diagram" style={{ width: '100%', maxHeight: 230, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <polygon
                    points={Array.from({ length: poly.sides }, (_, i) => {
                      const a = (i * 2 * Math.PI) / poly.sides - Math.PI / 2;
                      return `${(160 + 55 * Math.cos(a)).toFixed(1)},${(78 + 55 * Math.sin(a)).toFixed(1)}`;
                    }).join(' ')}
                    fill="var(--sx-accent-soft)"
                    stroke="var(--sx-accent-primary)"
                    strokeWidth="2"
                  />
                </svg>
                <label style={{ display: 'inline-block', marginTop: 12, fontSize: '0.8rem' }}>Polygon sides n ({polySides})<br /><input type="range" min={3} max={14} value={polySides} onChange={(e) => setPolySides(Number(e.target.value))} /></label>
              </>
            )}

            {simKind === 'chemistry' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'center' }}>
                  <svg viewBox="0 0 220 160" role="img" aria-label={`Bohr electron shells for atomic number ${chemZ}`} style={{ width: '100%', maxHeight: 210, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                    <circle cx="110" cy="80" r="10" fill="var(--sx-accent-primary)" />
                    <text x="110" y="83" fontSize="8" fill="var(--sx-accent-primary-fg)" textAnchor="middle">Z={chemZ}</text>
                    {shells.map((count, sIdx) => {
                      const r = 24 + sIdx * 16;
                      return (
                        <g key={sIdx}>
                          <circle cx="110" cy="80" r={r} fill="none" stroke="var(--sx-border-strong)" strokeWidth="1" />
                          {Array.from({ length: count }, (_, ei) => {
                            const a = (ei * 2 * Math.PI) / count + simT * 0.4;
                            return <circle key={ei} cx={110 + r * Math.cos(a)} cy={80 + r * Math.sin(a)} r="3" fill="var(--sx-accent-secondary)" />;
                          })}
                        </g>
                      );
                    })}
                  </svg>
                  <div style={{ fontSize: '0.78rem', overflowX: 'auto' }}>
                    <table className="sx-table">
                      <thead><tr><th>Steric</th><th>Shape</th><th>Angle</th><th>Ex</th></tr></thead>
                      <tbody>
                        {VSEPR_SHAPES.map((v) => (
                          <tr key={v.shape}><td>{v.steric}</td><td>{v.shape}</td><td className="sx-mono">{v.angle}</td><td>{v.example}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <label style={{ display: 'inline-block', marginTop: 12, fontSize: '0.8rem' }}>Atomic Number Z ({chemZ})<br /><input type="range" min={1} max={20} value={chemZ} onChange={(e) => setChemZ(Number(e.target.value))} /></label>
              </>
            )}

            {simKind === 'biology' && (
              <>
                <svg viewBox="0 0 320 150" role="img" aria-label="Logistic population growth curve" style={{ width: '100%', maxHeight: 230, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                  <line x1="20" y1="132" x2="305" y2="132" stroke="var(--sx-border-strong)" strokeWidth="1" />
                  <polyline
                    fill="none"
                    stroke="var(--sx-status-success)"
                    strokeWidth="2"
                    points={Array.from({ length: 45 }, (_, i) => {
                      const t = (i / 44) * 10;
                      const nVal = computeLogisticGrowth(10, 100, bioR, t);
                      return `${(20 + (i / 44) * 280).toFixed(1)},${(132 - (nVal / 100) * 110).toFixed(1)}`;
                    }).join(' ')}
                  />
                </svg>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
                  <label style={{ fontSize: '0.8rem' }}>Hardy-Weinberg allele p ({bioP.toFixed(2)}) · q ({hw.q.toFixed(2)})<br /><input type="range" min={0} max={1} step={0.05} value={bioP} onChange={(e) => setBioP(Number(e.target.value))} /></label>
                  <label style={{ fontSize: '0.8rem' }}>Logistic growth rate r ({bioR.toFixed(2)})<br /><input type="range" min={0.2} max={2.0} step={0.1} value={bioR} onChange={(e) => setBioR(Number(e.target.value))} /></label>
                </div>
              </>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" onClick={() => setSimPlaying((p) => !p)}>
                {simPlaying ? <><Pause size={14} strokeWidth={1.75} /> Pause</> : <><Play size={14} strokeWidth={1.75} /> Run</>}
              </Button>
              <Button size="sm" onClick={() => { setSimPlaying(false); setSimT((t) => t + 0.25); }}>
                <StepForward size={14} strokeWidth={1.75} /> Step +0.25s
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setSimPlaying(false); setSimT(0); }}>
                <RotateCcw size={14} strokeWidth={1.75} /> Reset
              </Button>
            </div>
          </Card>

          {/* GPU-Gated Lazy 3D Knowledge Graph (REQ-121) */}
          <Card padding={20}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <div>
                <strong>Optional 3D Knowledge Graph (REQ-121 — Lazy GPU-Gated)</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
                  Detected Hardware: <strong>Tier {capabilities.graphicsTier}</strong>. Zero heavy Three.js bundle loaded into the 200 KB core shell.
                </div>
              </div>
              <Button size="sm" variant={show3dKg ? 'primary' : 'secondary'} onClick={() => setShow3dKg((v) => !v)}>
                {show3dKg ? 'Hide 3D Graph' : 'Open 3D Graph'}
              </Button>
            </div>

            {show3dKg && (
              capabilities.graphicsTier === 0 ? (
                <StateError title="2D Fallback Enforced (Tier 0)" detail="Reduced-motion or low-resource hardware detected. Open Mastery & Graph → Knowledge Graph for the full 2D Cytoscape graph." />
              ) : !canLaunch3d ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--sx-text-secondary)' }}>
                    Your device is classified as <strong>Tier 1</strong>. Enable opt-in below to launch the lightweight interactive 3D perspective projection (drag to orbit, zero WebGL overhead).
                  </p>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                    <Switch label="Opt in to 3D graph on Tier 1 device" checked={optIn3d} onChange={setOptIn3d} />
                    Opt in to 3D projection
                  </label>
                </div>
              ) : (
                <Suspense fallback={<StateLoading label="Loading lazy 3D graph chunk…" />}>
                  <LazyKnowledgeGraph3D />
                </Suspense>
              )
            )}
          </Card>
        </div>
      )}

      {/* ===================== TAB 2: 10 CODING WORKSPACE TOOLS (REQ-257) ===================== */}
      {tab === 'coding' && (
        <Card padding={20}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
            {([
              ['trace', 'Tracer & Viz'],
              ['logic', 'Truth Table'],
              ['pseudo', 'Pseudocode & Flow'],
              ['complexity', 'Big-O Calc'],
              ['debug', 'Debug Checklist'],
              ['challenges', 'Challenges']
            ] as const).map(([id, label]) => (
              <Button key={id} size="sm" variant={codingSub === id ? 'primary' : 'ghost'} onClick={() => setCodingSub(id)}>
                {label}
              </Button>
            ))}
          </div>

          {codingSub === 'trace' && (
            <>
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
              {/* Bar chart visualization */}
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 110, padding: '8px 12px', marginBottom: 12, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)' }}>
                {activeStep.array.map((v, i) => {
                  const hi = activeStep.highlight.includes(i);
                  return (
                    <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                      <div style={{ width: '100%', height: `${Math.max(12, (v / maxArrVal) * 74)}px`, borderRadius: 4, background: hi ? 'var(--sx-accent-primary)' : 'var(--sx-accent-secondary)', opacity: hi ? 1 : 0.55 }} />
                      <span className="sx-mono sx-tabular" style={{ fontSize: '0.72rem', fontWeight: hi ? 700 : 500 }}>{v}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: '0.88rem', marginBottom: 12 }}>
                <strong>Step {activeStep.step}/{traceSteps.length}: {activeStep.label}</strong> — <span style={{ color: 'var(--sx-text-secondary)' }}>{activeStep.note}</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button size="sm" disabled={traceIdx === 0} onClick={() => setTraceIdx((i) => i - 1)}>Prev</Button>
                <Button size="sm" variant="primary" disabled={traceIdx >= traceSteps.length - 1} onClick={() => setTraceIdx((i) => i + 1)}>Next Step</Button>
                <Button size="sm" variant="ghost" onClick={() => setTraceIdx(0)}>Reset</Button>
              </div>
            </>
          )}

          {codingSub === 'logic' && (
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                <Select aria-label="Boolean operator" value={logicOp} onChange={(e) => setLogicOp(e.target.value as LogicOp)}>
                  {(['AND', 'OR', 'XOR', 'NAND', 'NOR', 'IMPLIES'] as LogicOp[]).map((op) => <option key={op} value={op}>{op}</option>)}
                </Select>
                <Badge>Non-eval Truth Table</Badge>
              </div>
              <table className="sx-table">
                <thead><tr><th>A</th><th>B</th><th>A {logicOp} B</th></tr></thead>
                <tbody>
                  {truthRows.map((r, i) => (
                    <tr key={i}><td className="sx-mono">{String(r.a)}</td><td className="sx-mono">{String(r.b)}</td><td className="sx-mono"><strong>{String(r.out)}</strong></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {codingSub === 'pseudo' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Select aria-label="Pseudocode template" value={pseudoId} onChange={(e) => setPseudoId(e.target.value)}>
                {PSEUDOCODE_LIBRARY.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.complexity})</option>)}
              </Select>
              <pre className="sx-mono" style={{ margin: 0, padding: 14, borderRadius: 'var(--sx-radius-md)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)', fontSize: '0.8rem', overflowX: 'auto' }}>
                {activePseudo.code}
              </pre>
              {/* Dynamic algorithm-specific SVG flowchart */}
              <svg viewBox="0 0 460 56" role="img" aria-label={`Flowchart for ${activePseudo.title}`} style={{ width: '100%', maxHeight: 74 }}>
                <rect x="4" y="10" width="96" height="36" rx="8" fill="var(--sx-bg-canvas)" stroke="var(--sx-border-strong)" />
                <text x="52" y="32" fontSize="9.5" textAnchor="middle" fill="var(--sx-text-primary)">{flowSteps[0]}</text>
                <line x1="100" y1="28" x2="120" y2="28" stroke="var(--sx-accent-primary)" strokeWidth="2" />
                <rect x="120" y="10" width="102" height="36" rx="8" fill="var(--sx-accent-soft)" stroke="var(--sx-accent-primary)" />
                <text x="171" y="32" fontSize="9.5" textAnchor="middle" fill="var(--sx-text-primary)">{flowSteps[1]}</text>
                <line x1="222" y1="28" x2="242" y2="28" stroke="var(--sx-accent-primary)" strokeWidth="2" />
                <rect x="242" y="10" width="104" height="36" rx="8" fill="var(--sx-bg-canvas)" stroke="var(--sx-accent-secondary)" />
                <text x="294" y="32" fontSize="9.5" textAnchor="middle" fill="var(--sx-text-primary)">{flowSteps[2]}</text>
                <line x1="346" y1="28" x2="366" y2="28" stroke="var(--sx-status-success)" strokeWidth="2" />
                <rect x="366" y="10" width="90" height="36" rx="8" fill="var(--sx-bg-canvas)" stroke="var(--sx-status-success)" />
                <text x="411" y="32" fontSize="9.5" textAnchor="middle" fill="var(--sx-text-primary)">{flowSteps[3]}</text>
              </svg>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Input aria-label="Coding note" placeholder="Write your intuition note to save with this template…" value={codingNote} onChange={(e) => setCodingNote(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
                <Button size="sm" variant="primary" onClick={() => void saveCodingNoteToLibrary()}>
                  <BookOpen size={14} strokeWidth={1.75} /> Save → Library
                </Button>
              </div>
            </div>
          )}

          {codingSub === 'complexity' && (
            <div>
              <label style={{ fontSize: '0.8rem', display: 'inline-block', marginBottom: 10 }}>
                Input Size n ({complexN.toLocaleString()})<br />
                <input type="range" min={10} max={50000} step={10} value={complexN} onChange={(e) => setComplexN(Number(e.target.value))} />
              </label>
              <table className="sx-table">
                <thead><tr><th>Big-O</th><th>Approx Ops</th><th>Example</th></tr></thead>
                <tbody>
                  {complexityRows.map((c) => (
                    <tr key={c.notation}><td className="sx-mono"><strong>{c.notation}</strong></td><td className="sx-mono sx-tabular">{c.ops.toLocaleString()}</td><td>{c.label}</td></tr>
                  ))}
                </tbody>
              </table>
              <p style={{ margin: '10px 0 0', fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
                At n = {complexN.toLocaleString()}, replacing O(n²) with O(n log n) cuts operations by roughly{' '}
                <strong>{Math.max(1, Math.round((complexityRows[4]?.ops ?? 1) / Math.max(1, complexityRows[3]?.ops ?? 1))).toLocaleString()}×</strong>.
              </p>
            </div>
          )}

          {codingSub === 'debug' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DEBUGGING_CHECKLIST.map((item) => (
                <label key={item.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 10px', borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)', fontSize: '0.83rem' }}>
                  <input type="checkbox" checked={Boolean(debugChecked[item.id])} onChange={(e) => toggleDebugCheck(item.id, e.target.checked)} style={{ marginTop: 3 }} />
                  <span><strong>{item.title}</strong> — <span style={{ color: 'var(--sx-text-secondary)' }}>{item.check}</span></span>
                </label>
              ))}
            </div>
          )}

          {codingSub === 'challenges' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {CODING_CHALLENGES.map((ch) => {
                const solved = Boolean(solvedChallenges[ch.id]);
                return (
                  <div key={ch.id} style={{ padding: 12, borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <strong>{ch.title}</strong>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        {solved && <Badge tone="success">Solved</Badge>}
                        <Badge tone="neutral">{ch.difficulty}</Badge>
                        <Badge tone="info">Target: {ch.target}</Badge>
                      </div>
                    </div>
                    <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: 'var(--sx-text-secondary)' }}>{ch.prompt}</p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Button size="sm" variant="ghost" onClick={() => setHintOpen((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))}>
                        {hintOpen[ch.id] ? 'Hide Hint' : 'Show Hint'}
                      </Button>
                      <Button size="sm" variant={solved ? 'secondary' : 'primary'} onClick={() => toggleChallengeSolved(ch.id)}>
                        {solved ? 'Mark Unsolved' : 'Mark Solved'}
                      </Button>
                    </div>
                    {hintOpen[ch.id] && <div style={{ marginTop: 6, fontSize: '0.8rem', color: 'var(--sx-text-primary)' }}>Hint: {ch.hint}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ===================== TAB 3: AUTOMATION (9 STARTER RULES) ===================== */}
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
              <Input aria-label="Rule name" placeholder="Rule name" value={rName} onChange={(e) => setRName(e.target.value)} />
              <Input aria-label="WHEN trigger" placeholder="WHEN…" value={rWhen} onChange={(e) => setRWhen(e.target.value)} />
              <Input aria-label="IF condition" placeholder="IF…" value={rIf} onChange={(e) => setRIf(e.target.value)} />
              <Input aria-label="THEN action" placeholder="THEN…" value={rThen} onChange={(e) => setRThen(e.target.value)} />
              <Select aria-label="Rule permission" value={rPerm} onChange={(e) => setRPerm(e.target.value)}>
                <option value="notifications">perm: notifications</option>
                <option value="tasks">perm: tasks</option>
                <option value="flashcards">perm: flashcards</option>
                <option value="crawler">perm: crawler</option>
                <option value="reflections">perm: reflections</option>
              </Select>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (!rName.trim()) return;
                  void rules.upsert(
                    { name: rName.trim(), trigger: rWhen, condition: rIf, action: rThen, enabled: true, permission: rPerm, permissionGranted: true },
                    editingRuleId ?? undefined
                  );
                  notifyToast(editingRuleId ? 'Rule updated.' : 'Rule saved.', 'success');
                  setRName('');
                  setEditingRuleId(null);
                }}
              >
                <Plus size={14} /> {editingRuleId ? 'Save Edit' : 'Add Rule'}
              </Button>
              {editingRuleId && (
                <Button size="sm" variant="ghost" onClick={() => { setEditingRuleId(null); setRName(''); }}>Cancel</Button>
              )}
            </div>
            {dryRunLog && <div style={{ marginTop: 10 }}><StateSuccess message={dryRunLog} onDismiss={() => setDryRunLog(null)} /></div>}
          </Card>

          {[
            ...STARTER_AUTOMATION_RULES.map((r, i) => {
              const ov = starterOverrides[i] ?? {};
              return {
                id: `starter-${i}`,
                starterIdx: i,
                isStarter: true,
                data: {
                  ...r,
                  enabled: ov.enabled ?? r.enabled,
                  permissionGranted: ov.permissionGranted ?? (r.permissionGranted ?? true)
                }
              };
            }),
            ...rules.items.map((r) => ({ id: r.id, starterIdx: -1, isStarter: false, data: { ...r.data, permissionGranted: r.data.permissionGranted ?? true } }))
          ].map((r) => (
            <Card key={r.id} padding={14}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong>{r.data.name}</strong>
                    <Badge tone={r.data.permissionGranted ? 'neutral' : 'danger'}>
                      {r.data.permissionGranted ? `perm: ${r.data.permission ?? 'notifications'}` : 'permission revoked'}
                    </Badge>
                  </div>
                  <div className="sx-mono" style={{ fontSize: '0.73rem', color: 'var(--sx-text-muted)' }}>
                    WHEN {r.data.trigger} → IF {r.data.condition} → THEN {r.data.action}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Button
                    size="sm"
                    onClick={() => {
                      const msg = killSwitch
                        ? `BLOCKED by Global Kill Switch (0 mutations): ${r.data.name}`
                        : !r.data.enabled
                          ? `SKIPPED (disabled): ${r.data.name}`
                          : !r.data.permissionGranted
                            ? `BLOCKED (permission revoked): ${r.data.name}`
                            : `DRY-RUN "${r.data.name}": would run "${r.data.action}" (0 DB mutations).`;
                      setDryRunLog(msg);
                      void metaCol.upsert({ ...meta, logs: [`${new Date().toLocaleTimeString()} · ${msg}`, ...meta.logs].slice(0, 20) }, 'main-auto');
                    }}
                  >
                    Dry-Run
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (r.isStarter) setStarterOverride(r.starterIdx, { permissionGranted: !r.data.permissionGranted });
                      else void rules.upsert({ ...r.data, permissionGranted: !r.data.permissionGranted }, r.id);
                    }}
                  >
                    {r.data.permissionGranted ? 'Revoke' : 'Grant'}
                  </Button>
                  <Switch
                    label={`Enable ${r.data.name}`}
                    checked={r.data.enabled}
                    onChange={(v) => {
                      if (r.isStarter) setStarterOverride(r.starterIdx, { enabled: v });
                      else void rules.upsert({ ...r.data, enabled: v }, r.id);
                    }}
                  />
                  {!r.isStarter && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit ${r.data.name}`}
                        onClick={() => {
                          setEditingRuleId(r.id);
                          setRName(r.data.name);
                          setRWhen(r.data.trigger);
                          setRIf(r.data.condition);
                          setRThen(r.data.action);
                          setRPerm(r.data.permission ?? 'notifications');
                        }}
                      >
                        <Pencil size={14} strokeWidth={1.75} />
                      </Button>
                      {confirmDeleteId === r.id ? (
                        <span style={{ display: 'inline-flex', gap: 4 }}>
                          <Button size="sm" variant="primary" onClick={() => { void rules.remove(r.id); setConfirmDeleteId(null); }}>Confirm</Button>
                          <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
                        </span>
                      ) : (
                        <Button size="sm" variant="ghost" aria-label={`Delete ${r.data.name}`} onClick={() => setConfirmDeleteId(r.id)}>
                          <Trash2 size={14} strokeWidth={1.75} />
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}

          {meta.logs.length > 0 && (
            <Card padding={14}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div className="sx-eyebrow">Dry-Run History Log ({meta.logs.length})</div>
                <Button size="sm" variant="ghost" onClick={() => void metaCol.upsert({ ...meta, logs: [] }, 'main-auto')}>Clear Log</Button>
              </div>
              <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                {meta.logs.map((entry, idx) => <div key={idx}>{entry}</div>)}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ===================== TAB 4: SIGNED .SYNADEX-PACK & PLUGIN GATE ===================== */}
      {tab === 'packs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={20}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Export Signed .synadex-pack Bundle (SHA-256 + Optional HMAC-SHA256)</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8, marginBottom: 10 }}>
              <Input aria-label="Pack title" value={packTitle} onChange={(e) => setPackTitle(e.target.value)} placeholder="Pack title" />
              <Input aria-label="Pack author" value={packAuthor} onChange={(e) => setPackAuthor(e.target.value)} placeholder="Author" />
              <Select aria-label="Pack type" value={packType} onChange={(e) => setPackType(e.target.value as SynadexPackType)}>
                {PACK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
              <Input aria-label="Optional signing passphrase" type="password" value={packPass} onChange={(e) => setPackPass(e.target.value)} placeholder="HMAC passphrase (RAM)" autoComplete="off" />
            </div>
            <p style={{ margin: '0 0 10px', fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
              Exports real rows from local DB: <strong>{notesCol.items.length}</strong> notes · <strong>{flashcardsCol.items.length}</strong> flashcards · <strong>{tasksCol.items.length}</strong> tasks · <strong>{questionsCol.items.length}</strong> questions.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              {PACK_ALLOWED_SCOPES.map((sc) => (
                <label key={sc} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
                  <input
                    type="checkbox"
                    checked={packScopes.includes(sc)}
                    onChange={(e) => setPackScopes((prev) => (e.target.checked ? [...prev, sc] : prev.filter((x) => x !== sc)))}
                  />
                  <code>{sc}</code>
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" onClick={() => void handleGeneratePack()}>
                <ShieldCheck size={14} strokeWidth={1.75} /> Generate Signed Pack
              </Button>
              {packExportJson && (
                <Button size="sm" onClick={downloadPackFile}>
                  <Download size={14} strokeWidth={1.75} /> Download .synadex-pack.json
                </Button>
              )}
            </div>
          </Card>

          <Card padding={20}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Verify &amp; Inspect Incoming .synadex-pack (Detects Tampering)</div>
            <textarea
              aria-label="Incoming synadex-pack JSON"
              rows={5}
              value={packImportJson}
              onChange={(e) => setPackImportJson(e.target.value)}
              placeholder='Paste .synadex-pack JSON here to verify SHA-256 checksum & optional HMAC signature…'
              className="sx-input sx-mono"
              style={{ padding: 12, fontSize: '0.78rem', marginBottom: 8 }}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Input aria-label="Verification passphrase" type="password" value={packVerifyPass} onChange={(e) => setPackVerifyPass(e.target.value)} placeholder="Passphrase (if HMAC-signed)" autoComplete="off" style={{ maxWidth: 260 }} />
              <Button size="sm" variant="primary" onClick={() => void handleVerifyPack()}>Verify Checksum &amp; Signature</Button>
              <input
                ref={packFileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void file.text().then((txt) => {
                    setPackImportJson(txt);
                    setPackVerifyResult(null);
                    setConfirmPackImport(false);
                  });
                }}
              />
              <Button size="sm" variant="ghost" onClick={() => packFileInputRef.current?.click()}>
                <Upload size={14} strokeWidth={1.75} /> Open Pack File
              </Button>
            </div>
            {packVerifyResult && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {packVerifyResult.ok ? <StateSuccess message={packVerifyResult.msg} /> : <StateError title="Pack Rejected" detail={packVerifyResult.msg} />}
                {packVerifyResult.ok && packVerifyResult.bundle && (
                  !confirmPackImport ? (
                    <div>
                      <Button size="sm" variant="secondary" onClick={() => setConfirmPackImport(true)}>
                        Import Verified Pack into Local DB
                      </Button>
                    </div>
                  ) : (
                    <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-strong)', background: 'var(--sx-bg-canvas)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: '0.8rem' }}>
                      <span>
                        Scopes: <code>{packVerifyResult.bundle.permissionScope.join(', ')}</code> ·{' '}
                        {packVerifyResult.bundle.payload.notes?.length ?? 0} notes,{' '}
                        {packVerifyResult.bundle.payload.flashcards?.length ?? 0} cards,{' '}
                        {packVerifyResult.bundle.payload.tasks?.length ?? 0} tasks
                      </span>
                      <Button size="sm" variant="primary" onClick={() => void handleImportVerifiedPack()}>Confirm Import</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmPackImport(false)}>Cancel</Button>
                    </div>
                  )
                )}
              </div>
            )}
          </Card>

          <Card padding={20}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Plugin Registry &amp; Manifest Gate (REQ-260 — §36)</div>
            <p style={{ margin: '0 0 10px', fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
              9 plugin types ({PLUGIN_TYPES.join(', ')}). Allowed permissions: <code>{PLUGIN_ALLOWED_PERMISSIONS.join(', ')}</code>. Max 64 MB RAM / 2000 ms CPU / no network.
            </p>
            <textarea
              aria-label="Plugin manifest JSON"
              rows={5}
              value={manifestJson}
              onChange={(e) => setManifestJson(e.target.value)}
              className="sx-input sx-mono"
              style={{ padding: 12, fontSize: '0.8rem', minHeight: 110 }}
            />
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {manifestCheck.ok ? <StateSuccess message={manifestCheck.msg} /> : <StateError title="Plugin Gate Blocked" detail={manifestCheck.msg} />}
              {manifestCheck.ok && manifestCheck.manifest && (
                <div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      void pluginsCol.upsert(manifestCheck.manifest!, manifestCheck.manifest!.id);
                      notifyToast(`Registered plugin "${manifestCheck.manifest!.name}".`, 'success');
                    }}
                  >
                    <Plus size={14} /> Register Plugin
                  </Button>
                </div>
              )}
            </div>
            {pluginsCol.items.length > 0 && (
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="sx-eyebrow">Registered Plugins ({pluginsCol.items.length})</div>
                {pluginsCol.items.map((p) => (
                  <div key={p.id} style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: '0.8rem' }}>
                      <strong>{p.data.name}</strong> <Badge tone="neutral">v{p.data.version}</Badge> <Badge tone="info">{p.data.type}</Badge>
                      <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginTop: 2 }}>
                        {p.data.attribution} · Compat {p.data.compatibility} · Limits: {p.data.resourceLimits.maxMemoryMb}MB / {p.data.resourceLimits.maxCpuMs}ms
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <Switch label={`Enable plugin ${p.data.name}`} checked={p.data.enabled} onChange={(v) => void pluginsCol.upsert({ ...p.data, enabled: v }, p.id)} />
                      <Button size="sm" variant="ghost" aria-label={`Remove plugin ${p.data.name}`} onClick={() => void pluginsCol.remove(p.id)}>
                        <Trash2 size={14} strokeWidth={1.75} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ===================== TAB 5: FILTER PARSER ===================== */}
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
