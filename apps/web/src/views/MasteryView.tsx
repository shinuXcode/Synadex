import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createEmptyCard, fsrs, Rating, type Card as FsrsCard, type Grade } from 'ts-fsrs';
import { AlertTriangle, Download, Network, Plus, Printer, Trash2, Upload } from 'lucide-react';
import {
  analyticsToCsv,
  buildExamKnowledgeGraph,
  CHART_TYPES,
  checkDimensionalEquality,
  computeLearningAnalytics,
  convertUnitValue,
  DIMENSION_UNITS,
  flashcardsToCsv,
  parseFlashcardsBulk,
  STARTER_EXAM_PACKS,
  STARTER_FORMULAS,
  type ChartTypeId,
  type ExamTemplate,
  type FormulaCatalogItem,
  type PostTestMetrics
} from '@synadex/core';
import { EXPANDED_EXAM_PACKS, EXPANDED_FORMULA_PACKS } from '@synadex/core/packs';
import {
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Input,
  PageIconFrame,
  Select,
  StateEmpty,
  StateError,
  StateLoading,
  StateSuccess
} from '@synadex/ui';
import { AnalyticsChartRenderer } from '../components/AnalyticsCharts';
import { MathText } from '../components/MathText';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

const TheoryLibraryPanel = lazy(() => import('../components/TheoryLibraryPanel').then((m) => ({ default: m.TheoryLibraryPanel })));

type MasteryTab = 'fsrs' | 'theory' | 'formulas' | 'analytics' | 'graph';
type CardKind = 'qa' | 'cloze' | 'formula' | 'image' | 'diagram' | 'handwritten' | 'audio';

interface DeckCard {
  deck: string;
  kind: CardKind;
  front: string;
  back: string;
  tags?: string[];
  fsrsState: FsrsCard;
}

interface WorkspaceProfile {
  activeExamId: string;
  preferredChartType: ChartTypeId;
}

interface WeeklyReflection {
  weekOf: string;
  wentWell: string;
  improveNext: string;
}

const NODE_COLORS: Record<string, string> = {
  exam: '#e4a348',
  subject: '#74b3a6',
  chapter: '#9f998d',
  topic: '#62c58f',
  concept: '#d4a373',
  formula: '#8ab4f8',
  flashcard: '#c7a4ff',
  mistake: '#eb7a6e',
  note: '#b8b2a5',
  task: '#f0b86e',
  question: '#7fc8c2'
};

export function MasteryView() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const setContinuation = useAppStore((s) => s.setContinuation);
  const lowResource = useAppStore((s) => s.settings.lowResourceMode);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const storageEstimate = useAppStore((s) => s.storageEstimate);

  const [tab, setTab] = useState<MasteryTab>('fsrs');
  const exams = useEntityCollection<ExamTemplate>('exams', true);
  const profileCol = useEntityCollection<WorkspaceProfile>('workspace_profile', true);
  const cards = useEntityCollection<DeckCard>('flashcards', false);
  const formulas = useEntityCollection<FormulaCatalogItem>('formulas', false);
  const attempts = useEntityCollection<{ title: string; finishedAt: string; metrics: PostTestMetrics }>('attempts', false);
  const mistakes = useEntityCollection<{ subject: string; resolved: boolean; repeats: number; conceptLink?: string }>('mistakes', false);
  const focusSessions = useEntityCollection<{ startedAt?: string; durationSec: number; interruptions: number; subject?: string }>('focus_sessions', false);
  const tasks = useEntityCollection<{ title: string; subject: string; dueDate: string; completed: boolean; estimatedMinutes: number }>('tasks', true);
  const notes = useEntityCollection<{ title: string; subject?: string }>('notes', false);
  const questions = useEntityCollection<{ subject: string; topic: string }>('questions', false);
  const reflections = useEntityCollection<WeeklyReflection>('weekly_reflections', true);

  const profile = profileCol.items[0]?.data;
  const availableExams = useMemo(() => {
    const map = new Map<string, ExamTemplate>();
    for (const e of exams.items) map.set(e.data.id, e.data);
    for (const p of [...STARTER_EXAM_PACKS, ...EXPANDED_EXAM_PACKS]) {
      if (!map.has(p.id)) map.set(p.id, p);
    }
    return Array.from(map.values());
  }, [exams.items]);

  const activeExam = useMemo(() => {
    if (profile?.activeExamId) {
      const hit = availableExams.find((e) => e.id === profile.activeExamId);
      if (hit) return hit;
    }
    return exams.items[0]?.data ?? availableExams[0]!;
  }, [profile?.activeExamId, availableExams, exams.items]);

  const chartType: ChartTypeId = profile?.preferredChartType ?? 'bar';

  const saveProfile = async (patch: Partial<WorkspaceProfile>) => {
    const next: WorkspaceProfile = {
      activeExamId: patch.activeExamId ?? activeExam.id,
      preferredChartType: patch.preferredChartType ?? chartType
    };
    await profileCol.upsert(next, profileCol.items[0]?.id ?? `${activeWorkspaceId}:profile`);
  };

  // FSRS state
  const scheduler = useMemo(() => fsrs(), []);
  const [deck, setDeck] = useState(activeExam.subjects[0]?.title ?? 'General');
  const [kind, setKind] = useState<CardKind>('qa');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [deckFilter, setDeckFilter] = useState('all');
  const [dueOnly, setDueOnly] = useState(false);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importFmt, setImportFmt] = useState<'json' | 'csv'>('csv');
  const [importPayload, setImportPayload] = useState('');

  // Formula state
  const [fQuery, setFQuery] = useState('');
  const [fSubFilter, setFSubFilter] = useState('all');
  const [lhsUnit, setLhsUnit] = useState('N');
  const [rhsUnit, setRhsUnit] = useState('J');
  const [convVal, setConvVal] = useState('1');
  const [convFrom, setConvFrom] = useState('J');
  const [convTo, setConvTo] = useState('cal');
  const [newFName, setNewFName] = useState('');
  const [newFSub, setNewFSub] = useState('');
  const [newFLatex, setNewFLatex] = useState('');

  // Analytics state
  const [showTable, setShowTable] = useState(false);
  const [daysWindow, setDaysWindow] = useState<7 | 30 | 90 | 'all'>('all');
  const [subFilter, setSubFilter] = useState('all');
  const [reflWell, setReflWell] = useState('');
  const [reflNext, setReflNext] = useState('');

  // Cytoscape 2D Knowledge Graph
  const cyRef = useRef<HTMLDivElement>(null);
  const [cyStatus, setCyStatus] = useState<'idle' | 'ready' | 'error'>('idle');

  useEffect(() => {
    void setContinuation({ route: 'mastery', label: 'Mastery & Graph', detail: `${activeExam.name} · ${tab}` });
  }, [tab, activeExam.name, setContinuation]);

  const audioSupported = typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined';

  const dueCards = useMemo(
    () => cards.items.filter((c) => new Date(c.data.fsrsState.due).getTime() <= Date.now()),
    [cards.items]
  );
  const forgottenCards = useMemo(
    () => cards.items.filter((c) => c.data.fsrsState.lapses >= 2),
    [cards.items]
  );
  const deckNames = useMemo(() => Array.from(new Set(cards.items.map((c) => c.data.deck))), [cards.items]);
  const visibleCards = useMemo(
    () =>
      cards.items.filter((c) => {
        if (deckFilter !== 'all' && c.data.deck !== deckFilter) return false;
        if (dueOnly && new Date(c.data.fsrsState.due).getTime() > Date.now()) return false;
        return true;
      }),
    [cards.items, deckFilter, dueOnly]
  );

  const addCard = async () => {
    if (!front.trim() || !back.trim()) return;
    await cards.upsert({
      deck: deck.trim() || 'Default',
      kind,
      front: front.trim(),
      back: back.trim(),
      tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
      fsrsState: createEmptyCard()
    });
    setFront('');
    setBack('');
    setTagsInput('');
    notifyToast('FSRS card scheduled locally.', 'success');
  };

  const reviewCard = async (id: string, data: DeckCard, rating: Grade) => {
    const hydrated: FsrsCard = {
      ...data.fsrsState,
      due: new Date(data.fsrsState.due),
      last_review: data.fsrsState.last_review ? new Date(data.fsrsState.last_review) : undefined
    };
    const next = scheduler.next(hydrated, new Date(), rating).card;
    await cards.upsert({ ...data, fsrsState: next }, id);
    setRevealedId(null);
    notifyToast(`Next review: ${next.due.toLocaleDateString()}`, 'success');
  };

  const commitCardImport = async () => {
    const res = parseFlashcardsBulk(importPayload, importFmt);
    if (res.errors.length > 0 && res.cards.length === 0) {
      notifyToast(res.errors[0]!, 'error');
      return;
    }
    for (const c of res.cards) {
      await cards.upsert({
        deck: c.deck,
        kind: c.kind,
        front: c.front,
        back: c.back,
        tags: c.tags,
        fsrsState: (c.fsrsState as FsrsCard | undefined) ?? createEmptyCard()
      });
    }
    setImportOpen(false);
    setImportPayload('');
    notifyToast(`Imported ${res.cards.length} flashcards (${res.errors.length} skipped).`, 'success');
  };

  const [includeExpandedFormulas, setIncludeExpandedFormulas] = useState(true);
  const catalogFormulas = useMemo(
    () => (includeExpandedFormulas ? [...STARTER_FORMULAS, ...EXPANDED_FORMULA_PACKS] : STARTER_FORMULAS),
    [includeExpandedFormulas]
  );

  const allFormulas = useMemo(() => {
    const userEntries = formulas.items.map((f) => ({ ...f.data, _id: f.id }));
    const starterEntries = catalogFormulas.map((f) => ({ ...f, _id: '' }));
    const merged = [...userEntries, ...starterEntries];
    const q = fQuery.trim().toLowerCase();
    const examSubs = new Set(activeExam.subjects.map((s) => s.title.toLowerCase()));
    return merged
      .filter((f) => (fSubFilter === 'all' || f.subject.toLowerCase() === fSubFilter.toLowerCase()))
      .filter((f) => (!q || `${f.name} ${f.subject} ${f.latex} ${f.symbols}`.toLowerCase().includes(q)))
      .sort((a, b) => Number(examSubs.has(b.subject.toLowerCase())) - Number(examSubs.has(a.subject.toLowerCase())));
  }, [formulas.items, catalogFormulas, fQuery, fSubFilter, activeExam.subjects]);

  const formulaSubjects = useMemo(
    () => Array.from(new Set([...activeExam.subjects.map((s) => s.title), ...catalogFormulas.map((f) => f.subject)])),
    [activeExam.subjects, catalogFormulas]
  );

  const dimCheck = useMemo(() => checkDimensionalEquality(lhsUnit, rhsUnit), [lhsUnit, rhsUnit]);
  const convResult = useMemo(() => {
    try {
      const n = Number(convVal);
      if (!Number.isFinite(n)) return 'Enter a number';
      return `${convertUnitValue(n, convFrom, convTo)} ${convTo}`;
    } catch (err) {
      return err instanceof Error ? err.message : 'Incompatible';
    }
  }, [convVal, convFrom, convTo]);

  const analyticsSnapshot = useMemo(
    () =>
      computeLearningAnalytics({
        attempts: attempts.items.map((a) => ({ finishedAt: a.data.finishedAt, metrics: a.data.metrics })),
        tasks: tasks.items.map((t) => t.data),
        focusSessions: focusSessions.items.map((f) => f.data),
        mistakes: mistakes.items.map((m) => m.data),
        cards: cards.items.map((c) => ({
          deck: c.data.deck,
          due: String(c.data.fsrsState.due),
          reps: c.data.fsrsState.reps,
          lapses: c.data.fsrsState.lapses
        })),
        formulaCount: catalogFormulas.length + formulas.items.length,
        totalEntities: storageEstimate?.recordCounts.entity_records ?? 0,
        subjectFilter: subFilter,
        examSubjects: activeExam.subjects.map((s) => s.title),
        daysWindow
      }),
    [attempts.items, tasks.items, focusSessions.items, mistakes.items, cards.items, formulas.items.length, catalogFormulas.length, storageEstimate, subFilter, activeExam.subjects, daysWindow]
  );

  const kgData = useMemo(
    () =>
      buildExamKnowledgeGraph({
        exam: activeExam,
        mistakes: mistakes.items.map((m) => m.data),
        cards: cards.items.map((c) => ({ deck: c.data.deck, front: c.data.front, lapses: c.data.fsrsState.lapses })),
        formulas: [...formulas.items.map((f) => f.data), ...STARTER_FORMULAS],
        tasks: tasks.items.map((t) => t.data),
        notes: notes.items.map((n) => n.data),
        questions: questions.items.map((q) => q.data)
      }),
    [activeExam, mistakes.items, cards.items, formulas.items, tasks.items, notes.items, questions.items]
  );

  // Lazy-loaded Cytoscape 2D Knowledge Graph dynamically tied to SELECTED EXAM/SCHOOL (zero JEE lock!)
  useEffect(() => {
    if (tab !== 'graph' || !cyRef.current) return;
    let destroyed = false;
    let cyInstance: { destroy: () => void } | null = null;
    void import('cytoscape')
      .then(({ default: cytoscape }) => {
        if (destroyed || !cyRef.current) return;
        cyInstance = cytoscape({
          container: cyRef.current,
          elements: [...kgData.nodes, ...kgData.edges],
          style: [
            {
              selector: 'node',
              style: {
                label: 'data(label)',
                'background-color': (ele: { data: (k: string) => string }) => NODE_COLORS[ele.data('kind')] ?? '#9f998d',
                color: '#f4f0e8',
                'font-size': '10px',
                'text-valign': 'bottom',
                'text-margin-y': 5,
                width: (ele: { data: (k: string) => string }) => (ele.data('kind') === 'exam' ? 24 : ele.data('kind') === 'subject' ? 18 : 12),
                height: (ele: { data: (k: string) => string }) => (ele.data('kind') === 'exam' ? 24 : ele.data('kind') === 'subject' ? 18 : 12)
              }
            },
            { selector: 'edge', style: { width: 1, 'line-color': '#55524b', 'curve-style': 'bezier' } }
          ],
          layout: { name: 'breadthfirst', directed: true, padding: 24, animate: !lowResource }
        });
        setCyStatus('ready');
      })
      .catch(() => setCyStatus('error'));
    return () => {
      destroyed = true;
      cyInstance?.destroy();
    };
  }, [tab, kgData, lowResource]);

  const downloadFile = (name: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <Network size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 4 · Active: {activeExam.name} ({activeExam.category})</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Mastery &amp; Graph
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.88rem' }}>
              ts-fsrs scheduling, subject-aware formulas, 17 metrics, all 11 chart types &amp; dynamic 2D knowledge graph.
            </p>
          </div>
        </div>
        <div className="sx-no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Select
            aria-label="Active exam or school"
            value={activeExam.id}
            onChange={(e) => void saveProfile({ activeExamId: e.target.value })}
          >
            {availableExams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.name} ({ex.category})</option>
            ))}
          </Select>
          <Button size="sm" onClick={() => downloadFile('synadex-fsrs-cards.json', JSON.stringify(cards.items.map((c) => c.data), null, 2), 'application/json')}>
            <Download size={14} strokeWidth={1.75} /> Cards JSON
          </Button>
          <Button size="sm" onClick={() => downloadFile('synadex-fsrs-cards.csv', flashcardsToCsv(cards.items.map((c) => c.data)), 'text/csv')}>
            <Download size={14} strokeWidth={1.75} /> Cards CSV
          </Button>
        </div>
      </header>

      <div className="sx-no-print">
        <AnimatedTabs
          layoutGroup="mastery-tabs"
          ariaLabel="Mastery sections"
          active={tab}
          onChange={setTab}
          items={[
            { id: 'fsrs', label: 'FSRS Cards', count: dueCards.length },
            { id: 'theory', label: 'Auto Theory & Sheets' },
            { id: 'formulas', label: 'Formulas & Units', count: allFormulas.length },
            { id: 'analytics', label: 'Analytics (11 Charts)' },
            { id: 'graph', label: '2D Knowledge Graph' }
          ]}
        />
      </div>

      {tab === 'fsrs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {forgottenCards.length > 0 && (
            <div className="sx-state-banner" style={{ borderColor: 'var(--sx-status-warning)', color: 'var(--sx-text-primary)' }}>
              <AlertTriangle size={15} strokeWidth={1.75} style={{ color: 'var(--sx-status-warning)' }} />
              <span>{forgottenCards.length} forgotten card(s) detected (2+ lapses) — prioritize these first.</span>
            </div>
          )}

          <Card padding={16}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Create FSRS Card (7 Formats)</div>
              <Button size="sm" onClick={() => setImportOpen((v) => !v)}>
                <Upload size={14} strokeWidth={1.75} /> {importOpen ? 'Close Import' : 'Bulk Import'}
              </Button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <Input aria-label="Deck name" placeholder="Deck (e.g. Biology)" value={deck} onChange={(e) => setDeck(e.target.value)} />
              <Select aria-label="Card kind" value={kind} onChange={(e) => setKind(e.target.value as CardKind)}>
                <option value="qa">Q&amp;A</option>
                <option value="cloze">Cloze</option>
                <option value="formula">Formula</option>
                <option value="image">Image Ref</option>
                <option value="diagram">Diagram</option>
                <option value="handwritten">Handwritten Ref</option>
                <option value="audio" disabled={!audioSupported}>Audio {audioSupported ? '(Ready)' : '(No Mic API)'}</option>
              </Select>
              <Input aria-label="Card tags" placeholder="Tags (comma-sep)" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
              <Input aria-label="Card front" placeholder="Front prompt ($KaTeX$ ok)" value={front} onChange={(e) => setFront(e.target.value)} />
              <Input aria-label="Card back" placeholder="Back answer" value={back} onChange={(e) => setBack(e.target.value)} />
              <Button variant="primary" size="sm" onClick={() => void addCard()}>
                <Plus size={14} strokeWidth={1.75} /> Add Card
              </Button>
            </div>
            {importOpen && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--sx-border-hairline)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Select aria-label="Flashcard import format" value={importFmt} onChange={(e) => setImportFmt(e.target.value as 'json' | 'csv')}>
                    <option value="csv">CSV (deck,kind,front,back,tags)</option>
                    <option value="json">JSON</option>
                  </Select>
                  <Button variant="primary" size="sm" onClick={() => void commitCardImport()}>Import Cards</Button>
                </div>
                <textarea
                  aria-label="Flashcard import payload"
                  rows={4}
                  className="sx-input sx-mono"
                  value={importPayload}
                  onChange={(e) => setImportPayload(e.target.value)}
                  placeholder={'deck,kind,front,back,tags\nBiology,qa,"Powerhouse of cell?","Mitochondria","cell|ncert"'}
                  style={{ width: '100%', padding: 10, fontSize: '0.78rem' }}
                />
              </div>
            )}
          </Card>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Select aria-label="Filter deck" value={deckFilter} onChange={(e) => setDeckFilter(e.target.value)}>
              <option value="all">All decks ({cards.items.length})</option>
              {deckNames.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
              <input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} />
              Due queue only ({dueCards.length})
            </label>
          </div>

          {visibleCards.length === 0 ? (
            <StateEmpty title="No matching flashcards" description="Create your first FSRS card above or bulk import JSON/CSV. Scheduling uses the real ts-fsrs algorithm." />
          ) : (
            <div className="sx-module-grid">
              {visibleCards.map((c) => {
                const isDue = new Date(c.data.fsrsState.due).getTime() <= Date.now();
                const shown = revealedId === c.id;
                return (
                  <Card key={c.id} padding={16}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <Badge tone={isDue ? 'warning' : 'success'}>{isDue ? 'Due now' : new Date(c.data.fsrsState.due).toLocaleDateString()}</Badge>
                        <Badge>{c.data.deck}</Badge>
                        {c.data.fsrsState.lapses >= 2 && <Badge tone="danger">Lapses: {c.data.fsrsState.lapses}</Badge>}
                      </div>
                      <Button size="sm" variant="ghost" aria-label="Delete card" onClick={() => void cards.remove(c.id)}>
                        <Trash2 size={14} strokeWidth={1.75} />
                      </Button>
                    </div>
                    <div style={{ fontWeight: 500, marginBottom: 8 }}><MathText text={c.data.front} /></div>
                    {shown ? (
                      <>
                        <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)', marginBottom: 10, fontSize: '0.88rem' }}>
                          <MathText text={c.data.back} />
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <Button size="sm" variant="danger" onClick={() => void reviewCard(c.id, c.data, Rating.Again)}>Again</Button>
                          <Button size="sm" onClick={() => void reviewCard(c.id, c.data, Rating.Hard)}>Hard</Button>
                          <Button size="sm" variant="primary" onClick={() => void reviewCard(c.id, c.data, Rating.Good)}>Good</Button>
                          <Button size="sm" onClick={() => void reviewCard(c.id, c.data, Rating.Easy)}>Easy</Button>
                        </div>
                      </>
                    ) : (
                      <Button size="sm" onClick={() => setRevealedId(c.id)}>Show Answer</Button>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'theory' && (
        <Suspense fallback={<StateLoading label="Loading Auto Theory & Formula Sheets…" />}>
          <TheoryLibraryPanel />
        </Suspense>
      )}

      {tab === 'formulas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sx-module-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
            <Card padding={16}>
              <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Dimensional Analysis Checker [M, L, T, I, Θ]</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                <Select aria-label="LHS unit" value={lhsUnit} onChange={(e) => setLhsUnit(e.target.value)}>
                  {Object.keys(DIMENSION_UNITS).map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
                <span className="sx-mono">≟</span>
                <Select aria-label="RHS unit" value={rhsUnit} onChange={(e) => setRhsUnit(e.target.value)}>
                  {Object.keys(DIMENSION_UNITS).map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </div>
              {dimCheck.equal ? <StateSuccess message={dimCheck.message} /> : <StateError title="Dimension Mismatch" detail={dimCheck.message} />}
            </Card>

            <Card padding={16}>
              <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Exact Unit Converter (1e-6+ Precision)</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <Input aria-label="Value" type="number" value={convVal} onChange={(e) => setConvVal(e.target.value)} style={{ width: 96 }} />
                <Select aria-label="From unit" value={convFrom} onChange={(e) => setConvFrom(e.target.value)}>
                  {Object.keys(DIMENSION_UNITS).map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
                <span>→</span>
                <Select aria-label="To unit" value={convTo} onChange={(e) => setConvTo(e.target.value)}>
                  {Object.keys(DIMENSION_UNITS).map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </div>
              <div className="sx-display sx-tabular" style={{ marginTop: 12, fontSize: '1.4rem', color: 'var(--sx-accent-primary)' }}>{convResult}</div>
            </Card>
          </div>

          <Card padding={16}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <Input aria-label="Search formulas" placeholder="Search formulas or symbols…" value={fQuery} onChange={(e) => setFQuery(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
              <Select aria-label="Filter formula subject" value={fSubFilter} onChange={(e) => setFSubFilter(e.target.value)}>
                <option value="all">All subjects (prioritizing {activeExam.name})</option>
                {formulaSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
              <Button size="sm" variant={includeExpandedFormulas ? 'primary' : 'ghost'} onClick={() => setIncludeExpandedFormulas((v) => !v)}>
                {includeExpandedFormulas ? `Expanded Packs (${catalogFormulas.length})` : `Starter Only (${STARTER_FORMULAS.length})`}
              </Button>
              <Input aria-label="New formula name" placeholder="Name" value={newFName} onChange={(e) => setNewFName(e.target.value)} style={{ width: 140 }} />
              <Input aria-label="New formula subject" placeholder="Subject" value={newFSub} onChange={(e) => setNewFSub(e.target.value)} style={{ width: 120 }} />
              <Input aria-label="New formula LaTeX" placeholder="LaTeX e.g. E=mc^2" value={newFLatex} onChange={(e) => setNewFLatex(e.target.value)} style={{ width: 150 }} />
              <Button size="sm" variant="primary" onClick={() => { if (newFName && newFLatex) { void formulas.upsert({ name: newFName, subject: newFSub || activeExam.subjects[0]?.title || 'Custom', latex: newFLatex, units: '', symbols: '', note: 'User sheet' }); setNewFName(''); setNewFLatex(''); } }}>Add</Button>
            </div>
            <div className="sx-module-grid">
              {allFormulas.map((f, i) => (
                <Card key={`${f.name}-${i}`} padding={14} style={{ background: 'var(--sx-bg-canvas)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <strong style={{ fontSize: '0.86rem' }}>{f.name}</strong>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <Badge>{f.subject}</Badge>
                      {f._id && (
                        <Button size="sm" variant="ghost" aria-label="Delete formula" onClick={() => void formulas.remove(f._id)}>
                          <Trash2 size={14} strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                  </div>
                  <div style={{ fontSize: '1.05rem', margin: '6px 0' }}><MathText text={f.latex} display /></div>
                  {f.symbols && <div style={{ fontSize: '0.72rem', color: 'var(--sx-text-secondary)' }}>Symbols: {f.symbols}</div>}
                  <div className="sx-mono" style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)', marginTop: 4 }}>
                    {f.units}{f.relatedTo ? ` · Related: ${f.relatedTo}` : ''} · {f.note}{f.license ? ` · ${f.license}` : ''}
                  </div>
                </Card>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sx-no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Select aria-label="Choose chart type" value={chartType} onChange={(e) => void saveProfile({ preferredChartType: e.target.value as ChartTypeId })}>
                {CHART_TYPES.map((ct) => <option key={ct.id} value={ct.id}>{ct.label}</option>)}
              </Select>
              <Select aria-label="Date range filter" value={String(daysWindow)} onChange={(e) => setDaysWindow(e.target.value === 'all' ? 'all' : Number(e.target.value) as 7 | 30 | 90)}>
                <option value="all">All time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </Select>
              <Select aria-label="Subject filter" value={subFilter} onChange={(e) => setSubFilter(e.target.value)}>
                <option value="all">All subjects ({activeExam.name})</option>
                {activeExam.subjects.map((s) => <option key={s.id} value={s.title}>{s.title}</option>)}
              </Select>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Button size="sm" onClick={() => setShowTable((v) => !v)}>
                {showTable ? 'Show Visual Chart' : 'Accessible Table'}
              </Button>
              <Button size="sm" onClick={() => downloadFile('synadex-analytics.csv', analyticsToCsv(analyticsSnapshot), 'text/csv')}>
                <Download size={14} strokeWidth={1.75} /> CSV
              </Button>
              <Button size="sm" onClick={() => downloadFile('synadex-analytics.json', JSON.stringify(analyticsSnapshot, null, 2), 'application/json')}>
                <Download size={14} strokeWidth={1.75} /> JSON
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer size={14} strokeWidth={1.75} /> Print PDF
              </Button>
            </div>
          </div>

          <Card padding={20}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 6 }}>
              <span className="sx-eyebrow">{CHART_TYPES.find((c) => c.id === chartType)?.label} · {activeExam.name}</span>
              {daysWindow !== 'all' && (
                <Badge tone="info">
                  Δ Focus vs prev {daysWindow}d: {analyticsSnapshot.periodDelta.focusMinDelta >= 0 ? '+' : ''}{analyticsSnapshot.periodDelta.focusMinDelta} min
                </Badge>
              )}
            </div>
            <AnalyticsChartRenderer chartType={chartType} snapshot={analyticsSnapshot} showTable={showTable} />
          </Card>

          <Card padding={18}>
            <div className="sx-eyebrow" style={{ marginBottom: 10 }}>All 17 Documented Metrics (Real Local State)</div>
            <div className="sx-module-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))' }}>
              {analyticsSnapshot.metrics.map((m) => (
                <div key={m.id} style={{ padding: 12, borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>{m.label}</div>
                  <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem', margin: '2px 0' }}>{m.value} <span className="sx-mono" style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>{m.unit}</span></div>
                  <div className="sx-mono" style={{ fontSize: '0.65rem', color: 'var(--sx-text-muted)' }}>{m.formula}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card padding={18} className="sx-no-print">
            <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Weekly Review &amp; Reflection Journal</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, marginBottom: 8 }}>
              <Input aria-label="What went well" placeholder="What went well this week?" value={reflWell} onChange={(e) => setReflWell(e.target.value)} />
              <Input aria-label="Next week focus" placeholder="One focus change for next week?" value={reflNext} onChange={(e) => setReflNext(e.target.value)} />
              <Button variant="primary" size="sm" onClick={() => { if (reflWell.trim() || reflNext.trim()) { void reflections.upsert({ weekOf: new Date().toISOString().slice(0, 10), wentWell: reflWell.trim(), improveNext: reflNext.trim() }); setReflWell(''); setReflNext(''); notifyToast('Weekly reflection saved locally.', 'success'); } }}>Save Reflection</Button>
            </div>
            {reflections.items.slice(0, 4).map((r) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '6px 0', borderTop: '1px solid var(--sx-border-hairline)' }}>
                <span><strong className="sx-mono">{r.data.weekOf}:</strong> {r.data.wentWell} → {r.data.improveNext}</span>
                <Button size="sm" variant="ghost" aria-label="Delete reflection" onClick={() => void reflections.remove(r.id)}>
                  <Trash2 size={14} strokeWidth={1.75} />
                </Button>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'graph' && (
        <Card padding={16}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong style={{ fontSize: '0.94rem' }}>2D Knowledge Graph — {activeExam.name} ({kgData.nodes.length} nodes · {kgData.edges.length} edges)</strong>
              <div style={{ fontSize: '0.75rem', color: 'var(--sx-text-muted)', marginTop: 2 }}>
                Links 11 node types: exam, subject, chapter (prereq edges), topic, concept, formula, flashcard, mistake, note, task, question.
              </div>
            </div>
            <Badge tone={cyStatus === 'ready' ? 'success' : 'neutral'}>{cyStatus === 'ready' ? '2D Live' : 'Loading'}</Badge>
          </div>
          {kgData.recommendedNextTopic && (
            <div style={{ marginBottom: 10 }}>
              <StateSuccess message={`Recommended next topic: ${kgData.recommendedNextTopic}`} />
            </div>
          )}
          <div
            ref={cyRef}
            style={{ width: '100%', height: 430, border: '1px solid var(--sx-border-hairline)', borderRadius: 'var(--sx-radius-md)', background: 'var(--sx-bg-canvas)' }}
            aria-label="Interactive 2D knowledge graph canvas"
          />
        </Card>
      )}
    </div>
  );
}
