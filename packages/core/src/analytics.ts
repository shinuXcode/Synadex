import type { ExamTemplate, PostTestMetrics } from './domains';

/* ============================================================================
 * 1. 11 REQUIRED CHART TYPES (REQ-054)
 * ============================================================================ */

export const CHART_TYPES = [
  { id: 'bar', label: 'Bar Chart' },
  { id: 'line', label: 'Line Chart' },
  { id: 'pie', label: 'Pie / Donut' },
  { id: 'heatmap', label: 'Activity Heatmap' },
  { id: 'radar', label: 'Radar Chart' },
  { id: 'progress-ring', label: 'Progress Rings' },
  { id: 'sparkline', label: 'Sparklines' },
  { id: 'histogram', label: 'Histogram' },
  { id: 'calendar', label: 'Calendar Grid' },
  { id: 'subject-comparison', label: 'Subject Comparison' },
  { id: 'time-trend', label: 'Time Trend (Area)' }
] as const;

export type ChartTypeId = (typeof CHART_TYPES)[number]['id'];

export interface AnalyticsMetricRow {
  id: string;
  label: string;
  value: number;
  unit: string;
  formula: string;
  prevValue?: number | null;
}

export interface AnalyticsInput {
  attempts: Array<{ finishedAt: string; metrics: PostTestMetrics }>;
  tasks: Array<{ subject: string; dueDate: string; completed: boolean; estimatedMinutes: number }>;
  focusSessions: Array<{ startedAt?: string; durationSec: number; interruptions: number; subject?: string }>;
  mistakes: Array<{ subject: string; resolved: boolean; repeats: number }>;
  cards: Array<{ deck: string; due: string; reps: number; lapses: number }>;
  formulaCount: number;
  totalEntities: number;
  subjectFilter?: string;
  examSubjects?: string[];
  daysWindow?: 7 | 30 | 90 | 'all';
  nowMs?: number;
}

export interface AnalyticsSnapshot {
  metrics: AnalyticsMetricRow[];
  subjectSeries: Array<{ subject: string; accuracyPct: number; taskPct: number; focusMin: number; mistakesOpen: number }>;
  trendPoints: Array<{ label: string; value: number; secondary: number }>;
  activityByDate: Record<string, number>;
  histogramBins: Array<{ label: string; count: number }>;
  periodDelta: { focusMinDelta: number; mockPctDelta: number | null };
}

function inWindow(iso: string | undefined, cutoffMs: number | null, endMs: number): boolean {
  if (!cutoffMs || !iso) return true;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return true;
  return t >= cutoffMs && t <= endMs;
}

/**
 * Computes ALL 17 documented learning analytics metrics (REQ-190) from real local DB rows.
 * Zero fake telemetry, zero fabricated baselines.
 */
export function computeLearningAnalytics(input: AnalyticsInput): AnalyticsSnapshot {
  const nowMs = input.nowMs ?? Date.now();
  const cutoffMs = input.daysWindow && input.daysWindow !== 'all'
    ? nowMs - input.daysWindow * 86_400_000
    : null;
  const prevStartMs = cutoffMs && input.daysWindow && input.daysWindow !== 'all'
    ? cutoffMs - input.daysWindow * 86_400_000
    : null;

  const subFilter = input.subjectFilter && input.subjectFilter !== 'all'
    ? input.subjectFilter.toLowerCase()
    : null;
  const matchSub = (s?: string) => !subFilter || (s ?? '').toLowerCase() === subFilter;

  const wAttempts = input.attempts.filter((a) => inWindow(a.finishedAt, cutoffMs, nowMs));
  const pAttempts = prevStartMs && cutoffMs
    ? input.attempts.filter((a) => inWindow(a.finishedAt, prevStartMs, cutoffMs))
    : [];

  const wTasks = input.tasks.filter((t) => matchSub(t.subject) && inWindow(t.dueDate, cutoffMs, nowMs));
  const wFocus = input.focusSessions.filter((f) => matchSub(f.subject) && inWindow(f.startedAt, cutoffMs, nowMs));
  const pFocus = prevStartMs && cutoffMs
    ? input.focusSessions.filter((f) => matchSub(f.subject) && inWindow(f.startedAt, prevStartMs, cutoffMs))
    : [];
  const wMistakes = input.mistakes.filter((m) => matchSub(m.subject));
  const wCards = input.cards.filter((c) => !subFilter || c.deck.toLowerCase().includes(subFilter));

  const totalFocusMin = Math.round(wFocus.reduce((s, f) => s + f.durationSec, 0) / 60);
  const prevFocusMin = Math.round(pFocus.reduce((s, f) => s + f.durationSec, 0) / 60);
  const totalInterrupt = wFocus.reduce((s, f) => s + f.interruptions, 0);
  const doneTasks = wTasks.filter((t) => t.completed).length;
  const taskCompletionPct = wTasks.length ? Number(((doneTasks / wTasks.length) * 100).toFixed(1)) : 0;

  let sumCorrect = 0;
  let sumAttempted = 0;
  let sumTotalQ = 0;
  let sumNegLost = 0;
  let sumTime = 0;

  const subjectStats = new Map<string, { c: number; att: number; tDone: number; tAll: number; focusSec: number; mOpen: number }>();
  const touch = (sub: string) => {
    const key = sub.trim() || 'General';
    if (!subjectStats.has(key)) subjectStats.set(key, { c: 0, att: 0, tDone: 0, tAll: 0, focusSec: 0, mOpen: 0 });
    return subjectStats.get(key)!;
  };
  for (const s of input.examSubjects ?? []) {
    if (matchSub(s)) touch(s);
  }

  for (const a of wAttempts) {
    sumNegLost += a.metrics.negativeMarksLost;
    sumTime += a.metrics.totalTimeSeconds;
    sumTotalQ += a.metrics.totalQuestions;
    for (const sb of a.metrics.subjectBreakdown) {
      if (!matchSub(sb.subject)) continue;
      const st = touch(sb.subject);
      st.c += sb.correct;
      st.att += sb.correct + sb.incorrect;
      sumCorrect += sb.correct;
      sumAttempted += sb.correct + sb.incorrect;
    }
  }
  for (const t of wTasks) {
    const st = touch(t.subject);
    st.tAll += 1;
    if (t.completed) st.tDone += 1;
  }
  for (const f of wFocus) {
    if (f.subject) touch(f.subject).focusSec += f.durationSec;
  }
  for (const m of wMistakes) {
    if (!m.resolved) touch(m.subject).mOpen += 1;
  }

  const mockMeanPct = wAttempts.length
    ? Number((wAttempts.reduce((s, a) => s + a.metrics.percentage, 0) / wAttempts.length).toFixed(1))
    : 0;
  const prevMockMeanPct = pAttempts.length
    ? Number((pAttempts.reduce((s, a) => s + a.metrics.percentage, 0) / pAttempts.length).toFixed(1))
    : null;
  const overallAccPct = sumAttempted ? Number(((sumCorrect / sumAttempted) * 100).toFixed(1)) : 0;
  const attemptRatePct = sumTotalQ ? Number(((sumAttempted / sumTotalQ) * 100).toFixed(1)) : 0;
  const avgTimeQ = sumTotalQ ? Number((sumTime / sumTotalQ).toFixed(1)) : 0;

  const dueQueue = wCards.filter((c) => new Date(c.due).getTime() <= nowMs).length;
  const reviewed = wCards.filter((c) => c.reps > 0).length;
  const retained = wCards.filter((c) => c.reps > 0 && c.lapses === 0).length;
  const retentionPct = reviewed ? Number(((retained / reviewed) * 100).toFixed(1)) : 0;

  const resolvedMistakes = wMistakes.filter((m) => m.resolved).length;
  const mistakeResPct = wMistakes.length ? Number(((resolvedMistakes / wMistakes.length) * 100).toFixed(1)) : 0;
  const repeatMistakes = wMistakes.filter((m) => m.repeats > 1).length;
  const activeDecks = new Set(wCards.map((c) => c.deck)).size;

  const subjectSeries = Array.from(subjectStats.entries()).map(([subject, st]) => ({
    subject,
    accuracyPct: st.att ? Math.round((st.c / st.att) * 100) : 0,
    taskPct: st.tAll ? Math.round((st.tDone / st.tAll) * 100) : 0,
    focusMin: Math.round(st.focusSec / 60),
    mistakesOpen: st.mOpen
  }));

  const withAcc = subjectSeries.filter((s) => s.accuracyPct > 0 || wAttempts.length > 0);
  const weakestAcc = withAcc.length ? Math.min(...withAcc.map((s) => s.accuracyPct)) : 0;
  const strongestAcc = withAcc.length ? Math.max(...withAcc.map((s) => s.accuracyPct)) : 0;

  const metrics: AnalyticsMetricRow[] = [
    { id: 'focus-min', label: 'Focus Minutes', value: totalFocusMin, unit: 'min', formula: 'Σ session.durationSec / 60', prevValue: prevStartMs ? prevFocusMin : null },
    { id: 'task-pct', label: 'Task Completion', value: taskCompletionPct, unit: '%', formula: 'completed_tasks / total_tasks × 100' },
    { id: 'mock-mean', label: 'Mock Mean Score', value: mockMeanPct, unit: '%', formula: 'mean(attempt.percentage)', prevValue: prevMockMeanPct },
    { id: 'overall-acc', label: 'Overall Accuracy', value: overallAccPct, unit: '%', formula: 'Σ correct / Σ attempted × 100' },
    { id: 'attempt-rate', label: 'Attempt Rate', value: attemptRatePct, unit: '%', formula: 'Σ attempted / Σ total_questions × 100' },
    { id: 'neg-lost', label: 'Negative Marks Lost', value: Number(sumNegLost.toFixed(2)), unit: 'pts', formula: 'Σ |wrong.marks|' },
    { id: 'avg-time-q', label: 'Avg Time / Question', value: avgTimeQ, unit: 's', formula: 'Σ totalTime / Σ totalQuestions' },
    { id: 'fsrs-due', label: 'FSRS Due Queue', value: dueQueue, unit: 'cards', formula: 'count(card.due ≤ now)' },
    { id: 'fsrs-ret', label: 'FSRS Retention Index', value: retentionPct, unit: '%', formula: 'count(reps > 0 && lapses == 0) / reviewed × 100' },
    { id: 'mistake-res', label: 'Mistake Resolution', value: mistakeResPct, unit: '%', formula: 'resolved / total_mistakes × 100' },
    { id: 'mistake-rep', label: 'Repeat Errors', value: repeatMistakes, unit: 'items', formula: 'count(mistake.repeats > 1)' },
    { id: 'active-decks', label: 'Active FSRS Decks', value: activeDecks, unit: 'decks', formula: 'distinct(card.deck)' },
    { id: 'formula-bank', label: 'Formula Bank Size', value: input.formulaCount, unit: 'formulas', formula: 'count(formulas)' },
    { id: 'interrupts', label: 'Focus Interruptions', value: totalInterrupt, unit: 'events', formula: 'Σ session.interruptions' },
    { id: 'sub-weak', label: 'Weakest Subject Acc', value: weakestAcc, unit: '%', formula: 'min(subject.accuracyPct)' },
    { id: 'sub-strong', label: 'Strongest Subject Acc', value: strongestAcc, unit: '%', formula: 'max(subject.accuracyPct)' },
    { id: 'entities', label: 'Persisted Records', value: input.totalEntities, unit: 'rows', formula: 'sum(all local DB collections)' }
  ];

  // Real activity heatmap by ISO day
  const activityByDate: Record<string, number> = {};
  const bump = (iso: string | undefined, amount = 1) => {
    if (!iso) return;
    const day = iso.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) activityByDate[day] = (activityByDate[day] ?? 0) + amount;
  };
  for (const a of wAttempts) bump(a.finishedAt, 2);
  for (const t of wTasks) if (t.completed) bump(t.dueDate, 1);
  for (const f of wFocus) bump(f.startedAt, Math.max(1, Math.round(f.durationSec / 900)));

  // Trend points (attempts sorted chronologically, or subject series fallback if zero attempts)
  const sortedAtt = [...wAttempts].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  const trendPoints = sortedAtt.length > 0
    ? sortedAtt.map((a, i) => ({
        label: a.finishedAt.slice(5, 10) || `M${i + 1}`,
        value: a.metrics.percentage,
        secondary: a.metrics.accuracyPct
      }))
    : subjectSeries.map((s) => ({
        label: s.subject.slice(0, 10),
        value: s.taskPct,
        secondary: s.accuracyPct
      }));

  // Score distribution histogram (5 real buckets)
  const bins = [
    { label: '0–20%', min: 0, max: 20, count: 0 },
    { label: '21–40%', min: 20.01, max: 40, count: 0 },
    { label: '41–60%', min: 40.01, max: 60, count: 0 },
    { label: '61–80%', min: 60.01, max: 80, count: 0 },
    { label: '81–100%', min: 80.01, max: 100, count: 0 }
  ];
  for (const a of wAttempts) {
    const p = Math.max(0, Math.min(100, a.metrics.percentage));
    const hit = bins.find((b) => p >= b.min && p <= b.max) ?? bins[0]!;
    hit.count += 1;
  }

  return {
    metrics,
    subjectSeries,
    trendPoints,
    activityByDate,
    histogramBins: bins.map(({ label, count }) => ({ label, count })),
    periodDelta: {
      focusMinDelta: totalFocusMin - prevFocusMin,
      mockPctDelta: prevMockMeanPct !== null ? Number((mockMeanPct - prevMockMeanPct).toFixed(1)) : null
    }
  };
}

export function analyticsToCsv(snapshot: AnalyticsSnapshot): string {
  const esc = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const lines = ['Metric,Value,Unit,Formula'];
  for (const m of snapshot.metrics) {
    lines.push([esc(m.label), esc(m.value), esc(m.unit), esc(m.formula)].join(','));
  }
  return lines.join('\n');
}

/* ============================================================================
 * 2. SUBJECT-AWARE FORMULA INTELLIGENCE PACK (REQ-250 — NOT JEE-ONLY)
 * ============================================================================ */

export interface FormulaCatalogItem {
  name: string;
  subject: string;
  latex: string;
  units: string;
  symbols: string;
  relatedTo?: string;
  note: string;
  source?: string;
  license?: string;
  pack?: string;
}

export const STARTER_FORMULAS: FormulaCatalogItem[] = [
  { name: "Newton's Second Law", subject: 'Physics', latex: 'F = ma', units: 'N = kg·m/s²', symbols: 'F: force, m: mass, a: acceleration', relatedTo: 'Kinetic Energy', note: 'Net force equals rate of change of momentum.' },
  { name: 'Kinetic Energy', subject: 'Physics', latex: 'K = \\frac{1}{2}mv^2', units: 'J', symbols: 'K: energy, m: mass, v: speed', relatedTo: "Newton's Second Law", note: 'Translational kinetic energy.' },
  { name: 'Thin Lens Equation', subject: 'Physics', latex: '\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}', units: 'm⁻¹', symbols: 'f: focal length, v: image, u: object', note: 'Cartesian sign convention.' },
  { name: 'Ideal Gas Law', subject: 'Chemistry', latex: 'PV = nRT', units: 'Pa·m³ = J', symbols: 'P: pressure, V: vol, n: moles, R: 8.314, T: temp', relatedTo: 'Gibbs Free Energy', note: 'Ideal gas equation of state.' },
  { name: 'Gibbs Free Energy', subject: 'Chemistry', latex: '\\Delta G = \\Delta H - T\\Delta S', units: 'J', symbols: 'G: Gibbs, H: enthalpy, S: entropy, T: K', relatedTo: 'Ideal Gas Law', note: 'Spontaneous at constant T, P when ΔG < 0.' },
  { name: 'Quadratic Formula', subject: 'Mathematics', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', units: 'dimensionless', symbols: 'a,b,c: real coefficients (a ≠ 0)', note: 'Roots of ax² + bx + c = 0.' },
  { name: 'Hardy-Weinberg Equilibrium', subject: 'Biology', latex: 'p^2 + 2pq + q^2 = 1', units: 'dimensionless', symbols: 'p: dominant allele freq, q: recessive (p+q=1)', note: 'Population genetics baseline under no selection.' },
  { name: 'Cardiac Output', subject: 'Biology', latex: 'CO = HR \\times SV', units: 'mL/min', symbols: 'HR: beats/min, SV: stroke volume (mL)', note: 'Volume pumped by each ventricle per minute.' },
  { name: 'Master Theorem (Case 2)', subject: 'Algorithms & DS', latex: 'T(n) = \\Theta(n^{\\log_b a} \\log n)', units: 'ops', symbols: 'a: subproblems, b: split factor', note: 'Recurrence T(n) = aT(n/b) + f(n).' },
  { name: 'Price Elasticity of Demand', subject: 'Indian Economy', latex: 'E_d = \\frac{\\%\\Delta Q_d}{\\%\\Delta P}', units: 'dimensionless', symbols: 'Qd: quantity demanded, P: price', note: '|Ed| > 1 indicates elastic demand.' }
];

/* Expanded formula packs moved to lazy subpath `@synadex/core/packs` to preserve core shell budget. */

/* ============================================================================
 * 3. FLASHCARD CSV/JSON BULK ROUND-TRIP (REQ-111)
 * ============================================================================ */

export interface FlashcardPortable {
  deck: string;
  kind: 'qa' | 'cloze' | 'formula' | 'image' | 'diagram' | 'handwritten' | 'audio';
  front: string;
  back: string;
  tags?: string[];
  fsrsState?: unknown;
}

export function flashcardsToCsv(cards: FlashcardPortable[]): string {
  const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const lines = ['deck,kind,front,back,tags'];
  for (const c of cards) {
    lines.push([esc(c.deck), esc(c.kind), esc(c.front), esc(c.back), esc((c.tags ?? []).join('|'))].join(','));
  }
  return lines.join('\n');
}

export function parseFlashcardsBulk(raw: string, format: 'json' | 'csv'): { cards: FlashcardPortable[]; errors: string[] } {
  const cards: FlashcardPortable[] = [];
  const errors: string[] = [];
  const validKinds = new Set(['qa', 'cloze', 'formula', 'image', 'diagram', 'handwritten', 'audio']);

  if (format === 'json') {
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      list.forEach((item, idx) => {
        if (!item || typeof item !== 'object' || !String(item.front ?? '').trim() || !String(item.back ?? '').trim()) {
          errors.push(`Row ${idx + 1}: front and back required.`);
          return;
        }
        const k = String(item.kind ?? 'qa');
        cards.push({
          deck: String(item.deck ?? 'Default').trim() || 'Default',
          kind: (validKinds.has(k) ? k : 'qa') as FlashcardPortable['kind'],
          front: String(item.front).trim(),
          back: String(item.back).trim(),
          tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
          fsrsState: item.fsrsState
        });
      });
    } catch (err) {
      errors.push(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
    return { cards, errors };
  }

  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { cards, errors: ['CSV requires a header row and at least one card row.'] };
  const splitRow = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        if (q && line[i + 1] === '"') { cur += '"'; i++; }
        else q = !q;
      } else if (ch === ',' && !q) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitRow(lines[0]!).map((h) => h.toLowerCase());
  lines.slice(1).forEach((line, idx) => {
    const vals = splitRow(line);
    const get = (k: string) => vals[headers.indexOf(k)] ?? '';
    const front = get('front');
    const back = get('back');
    if (!front || !back) {
      errors.push(`CSV line ${idx + 2}: front and back required.`);
      return;
    }
    const kindRaw = get('kind') || 'qa';
    cards.push({
      deck: get('deck') || 'Default',
      kind: (validKinds.has(kindRaw) ? kindRaw : 'qa') as FlashcardPortable['kind'],
      front,
      back,
      tags: get('tags') ? get('tags').split('|').map((t) => t.trim()).filter(Boolean) : []
    });
  });
  return { cards, errors };
}

/* ============================================================================
 * 4. DYNAMIC 11-NODE KNOWLEDGE GRAPH ENGINE (REQ-120 — ZERO JEE LOCK)
 * ============================================================================ */

export type KgNodeKind =
  | 'exam'
  | 'subject'
  | 'chapter'
  | 'topic'
  | 'concept'
  | 'formula'
  | 'flashcard'
  | 'mistake'
  | 'note'
  | 'task'
  | 'question';

export interface KgGraphData {
  nodes: Array<{ data: { id: string; label: string; kind: KgNodeKind } }>;
  edges: Array<{ data: { source: string; target: string; relation: string } }>;
  prereqGaps: string[];
  recommendedNextTopic: string | null;
}

export function buildExamKnowledgeGraph(opts: {
  exam: ExamTemplate;
  mistakes: Array<{ subject: string; resolved: boolean; conceptLink?: string }>;
  cards: Array<{ deck: string; front: string; lapses: number }>;
  formulas: Array<{ name: string; subject: string }>;
  tasks: Array<{ title: string; subject: string; completed: boolean }>;
  notes: Array<{ title: string; subject?: string }>;
  questions: Array<{ subject: string; topic: string }>;
}): KgGraphData {
  const nodes: KgGraphData['nodes'] = [];
  const edges: KgGraphData['edges'] = [];
  const seenNodes = new Set<string>();
  const addNode = (id: string, label: string, kind: KgNodeKind) => {
    if (seenNodes.has(id)) return;
    seenNodes.add(id);
    nodes.push({ data: { id, label: label.slice(0, 32), kind } });
  };
  const addEdge = (source: string, target: string, relation: string) => {
    if (source === target || !seenNodes.has(source) || !seenNodes.has(target)) return;
    edges.push({ data: { source, target, relation } });
  };

  const examNodeId = `exam:${opts.exam.id}`;
  addNode(examNodeId, opts.exam.name, 'exam');

  const subjectIds = new Map<string, string>();
  const prereqGaps: string[] = [];
  let firstOpenTopic: string | null = null;

  for (const sub of opts.exam.subjects) {
    const sid = `sub:${sub.id}`;
    addNode(sid, sub.title, 'subject');
    addEdge(examNodeId, sid, 'contains');
    subjectIds.set(sub.title.toLowerCase(), sid);

    let prevChapId: string | null = null;
    for (const ch of sub.chapters) {
      const cid = `ch:${sub.id}:${ch.id}`;
      addNode(cid, ch.title, 'chapter');
      addEdge(sid, cid, 'chapter');
      if (prevChapId) addEdge(prevChapId, cid, 'prereq');
      prevChapId = cid;
      for (const tp of ch.topics.slice(0, 3)) {
        const tid = `tp:${sub.id}:${ch.id}:${tp.id}`;
        addNode(tid, tp.title, 'topic');
        addEdge(cid, tid, 'topic');
        if (!firstOpenTopic) firstOpenTopic = `${sub.title} → ${tp.title}`;
      }
    }
  }

  const findSubId = (subject?: string) => {
    const low = (subject ?? '').toLowerCase();
    for (const [k, v] of subjectIds.entries()) {
      if (k === low || low.includes(k) || k.includes(low)) return v;
    }
    return examNodeId;
  };

  // Mistakes & linked concepts
  opts.mistakes.filter((m) => !m.resolved).slice(0, 8).forEach((m, i) => {
    const mid = `mistake:${i}`;
    const parent = findSubId(m.subject);
    addNode(mid, `Gap: ${m.subject}`, 'mistake');
    addEdge(parent, mid, 'gap');
    prereqGaps.push(m.conceptLink ? `${m.subject} (${m.conceptLink})` : m.subject);
    if (m.conceptLink) {
      const conId = `concept:${m.conceptLink.toLowerCase().replace(/\s+/g, '-')}`;
      addNode(conId, m.conceptLink, 'concept');
      addEdge(conId, mid, 'needs-review');
    }
  });

  // Formulas
  opts.formulas.filter((f) => findSubId(f.subject) !== examNodeId).slice(0, 8).forEach((f, i) => {
    const fid = `formula:${i}`;
    addNode(fid, f.name, 'formula');
    addEdge(findSubId(f.subject), fid, 'formula');
  });

  // Flashcards
  opts.cards.slice(0, 6).forEach((c, i) => {
    const fid = `card:${i}`;
    addNode(fid, c.front, 'flashcard');
    addEdge(findSubId(c.deck), fid, c.lapses > 0 ? 'review-due' : 'reinforces');
  });

  // Open tasks
  opts.tasks.filter((t) => !t.completed).slice(0, 6).forEach((t, i) => {
    const tid = `task:${i}`;
    addNode(tid, t.title, 'task');
    addEdge(findSubId(t.subject), tid, 'scheduled');
  });

  // Notes & Questions
  opts.notes.slice(0, 4).forEach((n, i) => {
    const nid = `note:${i}`;
    addNode(nid, n.title, 'note');
    addEdge(findSubId(n.subject), nid, 'note');
  });
  opts.questions.slice(0, 4).forEach((q, i) => {
    const qid = `q:${i}`;
    addNode(qid, `Q: ${q.topic}`, 'question');
    addEdge(findSubId(q.subject), qid, 'practice');
  });

  const recommendedNextTopic = prereqGaps[0]
    ? `Revise gap: ${prereqGaps[0]}`
    : firstOpenTopic;

  return { nodes, edges, prereqGaps: Array.from(new Set(prereqGaps)), recommendedNextTopic };
}
