import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  FileQuestion,
  Flag,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  extractSourceMetaFromTags,
  gradePracticeSubmission,
  recordQuestionAttempt,
  sanitizeQuestionForPractice,
  type PracticeGradeStatus
} from '@synadex/core/practice';
import {
  computePostTestMetrics,
  extractOptionKey,
  MARKING_PRESETS,
  MISTAKE_CATEGORIES,
  parseQuestionsBulk,
  PRACTICE_MODES,
  QUESTION_TYPES,
  selectPracticeSet,
  type AttemptItem,
  type BreakdownRow,
  type MistakeCategory,
  type PostTestMetrics,
  type PracticeMode,
  type QuestionRecord,
  type QuestionType
} from '@synadex/core';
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
  StateLoading
} from '@synadex/ui';
import { MathText } from '../components/MathText';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

type PracticeTab = 'bank' | 'auto-bank' | 'cbt' | 'mistakes' | 'import';

const AutoQuestionBankPanel = lazy(() =>
  import('../components/AutoQuestionBankPanel').then((m) => ({ default: m.AutoQuestionBankPanel }))
);
const MaskedSourceCropPanel = lazy(() =>
  import('../components/MaskedSourceCropPanel').then((m) => ({ default: m.MaskedSourceCropPanel }))
);

const QUICK_MATH_TOKENS = ['\\frac{}{}', '^{}', '\\sqrt{}', '\\pi ', '\\theta ', '\\alpha ', '\\int ', '\\pm '];

const OPTION_TYPES: ReadonlySet<QuestionType> = new Set([
  'single-mcq',
  'multi-msq',
  'assertion-reason',
  'statement-eval',
  'case-study',
  'comprehension',
  'diagram-based'
]);

const SUBJECTIVE_TYPES: ReadonlySet<QuestionType> = new Set([
  'short-subjective',
  'long-subjective'
]);

interface MistakeRecord {
  questionId: string;
  stem: string;
  subject: string;
  category: MistakeCategory;
  note: string;
  conceptLink?: string;
  nextReviewDate?: string;
  screenshotDataUrl?: string;
  linkedDrawingId?: string;
  repeats: number;
  retryWins?: number;
  resolved: boolean;
}

interface ActiveCbtSession {
  title: string;
  mode: PracticeMode;
  markingPresetId: string;
  questionIds: string[];
  answers: Record<string, string>;
  marked: Record<string, boolean>;
  visited: Record<string, boolean>;
  timeByQuestion: Record<string, number>;
  currentIndex: number;
  startedAt: number;
  lastQuestionEnteredAt: number;
  durationSec: number;
}

interface ReviewItem {
  questionId: string;
  stem: string;
  subject?: string;
  chapter?: string;
  lectureLabel?: string | null;
  userAnswer: string;
  correctAnswer: string;
  solution: string;
  source?: string;
  sourceDocumentId?: string | null;
  sourcePages?: number[];
  status: PracticeGradeStatus;
  marks: number;
  timeSpentSeconds: number;
}

interface SavedAttempt {
  title: string;
  finishedAt: string;
  metrics: PostTestMetrics;
  reviews?: ReviewItem[];
}

const DEMO_FIXTURE_QUESTIONS: QuestionRecord[] = [
  {
    id: 'demo-phy-1',
    type: 'single-mcq',
    examId: 'demo',
    subject: 'Physics',
    chapter: 'Kinematics',
    topic: 'Projectile Motion',
    difficulty: 'easy',
    stem: 'A projectile is launched with speed $v$ at angle $\\theta = 45^\\circ$. What is its horizontal range (ignoring drag)?',
    options: ['A: $v^2 / (2g)$', 'B: $v^2 / g$', 'C: $2v^2 / g$', 'D: $v^2 / (4g)$'],
    correctAnswer: 'B',
    tolerance: 0,
    solution: 'Range $R = \\frac{v^2 \\sin(2\\theta)}{g}$. At $\\theta = 45^\\circ$, $\\sin 90^\\circ = 1$, so $R = \\frac{v^2}{g}$.',
    tags: ['demo-fixture'],
    marksPositive: 4,
    marksNegative: -1,
    expectedSeconds: 60,
    source: 'Synadex Format Demo Fixture (NOT a real PYQ)',
    license: 'MIT',
    isPyq: false,
    createdAt: new Date().toISOString()
  },
  {
    id: 'demo-math-1',
    type: 'numerical',
    examId: 'demo',
    subject: 'Mathematics',
    chapter: 'Calculus',
    topic: 'Definite Integration',
    difficulty: 'medium',
    stem: 'Evaluate $\\int_0^2 3x^2\\,dx$.',
    options: [],
    correctAnswer: '8',
    tolerance: 0.01,
    solution: '$[x^3]_0^2 = 8 - 0 = 8$.',
    tags: ['demo-fixture'],
    marksPositive: 4,
    marksNegative: 0,
    expectedSeconds: 90,
    source: 'Synadex Format Demo Fixture (NOT a real PYQ)',
    license: 'MIT',
    isPyq: false,
    createdAt: new Date().toISOString()
  },
  {
    id: 'demo-chem-1',
    type: 'multi-msq',
    examId: 'demo',
    subject: 'Chemistry',
    chapter: 'Thermodynamics',
    topic: 'State Functions',
    difficulty: 'medium',
    stem: 'Which of the following are thermodynamic state functions? (Select all that apply)',
    options: ['A: Enthalpy (H)', 'B: Work (w)', 'C: Entropy (S)', 'D: Heat (q)'],
    correctAnswer: 'A,C',
    tolerance: 0,
    solution: 'Enthalpy and Entropy depend only on state; work and heat are path functions.',
    tags: ['demo-fixture'],
    marksPositive: 4,
    marksNegative: -2,
    markingPartial: true,
    expectedSeconds: 90,
    source: 'Synadex Format Demo Fixture (NOT a real PYQ)',
    license: 'MIT',
    isPyq: false,
    createdAt: new Date().toISOString()
  }
];

function BreakdownTable({ title, rows }: { title: string; rows: BreakdownRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div style={{ marginTop: 14 }}>
      <div className="sx-eyebrow" style={{ marginBottom: 6 }}>{title}</div>
      <div style={{ overflowX: 'auto' }}>
        <table className="sx-table">
          <thead>
            <tr><th>Group</th><th>Score</th><th>Correct</th><th>Wrong</th><th>Unattempted</th><th>Accuracy</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.key}</td>
                <td className="sx-tabular">{r.score}/{r.maxScore}</td>
                <td className="sx-tabular">{r.correct}</td>
                <td className="sx-tabular">{r.incorrect}</td>
                <td className="sx-tabular">{r.unattempted}</td>
                <td className="sx-tabular">{r.accuracyPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PracticeView() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const setContinuation = useAppStore((s) => s.setContinuation);

  const questions = useEntityCollection<QuestionRecord>('questions', false);
  const mistakes = useEntityCollection<MistakeRecord>('mistakes', false);
  const attempts = useEntityCollection<SavedAttempt>('attempts', false);
  const cbtDraft = useEntityCollection<ActiveCbtSession>('cbt_active', false);
  const drawingsCol = useEntityCollection<{ title: string; paths: string[] }>('drawings', false);

  const [tab, setTab] = useState<PracticeTab>('bank');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSub, setFilterSub] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterDiff, setFilterDiff] = useState('all');
  const [bankLimit, setBankLimit] = useState(50);

  // Practice launcher config
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('timed');
  const [markingPresetId, setMarkingPresetId] = useState<string>('jee-main');
  const [customMinutes, setCustomMinutes] = useState('10');

  // Add / Edit Question form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [qType, setQType] = useState<QuestionType>('single-mcq');
  const [qSubject, setQSubject] = useState('Physics');
  const [qChapter, setQChapter] = useState('Kinematics');
  const [qTopic, setQTopic] = useState('General');
  const [qSubtopic, setQSubtopic] = useState('');
  const [qDiff, setQDiff] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [qStem, setQStem] = useState('');
  const [qOptions, setQOptions] = useState('A: , B: , C: , D: ');
  const [qAnswer, setQAnswer] = useState('A');
  const [qMarksPos, setQMarksPos] = useState('4');
  const [qMarksNeg, setQMarksNeg] = useState('-1');
  const [qExpSec, setQExpSec] = useState('120');
  const [qSolution, setQSolution] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qNotes, setQNotes] = useState('');
  const [qSource, setQSource] = useState('Personal Practice Notes');
  const [qLicense, setQLicense] = useState('Personal');
  const [qPyq, setQPyq] = useState(false);
  const [qYear, setQYear] = useState('');
  const [qSession, setQSession] = useState('');
  const [qShift, setQShift] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Mistakes filters
  const [mistakeFilter, setMistakeFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [mistakeCatFilter, setMistakeCatFilter] = useState<'all' | MistakeCategory>('all');

  // Import state (Web Worker offloaded — REQ-083)
  const [importFormat, setImportFormat] = useState<'json' | 'csv' | 'markdown'>('json');
  const [importText, setImportText] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importPreview, setImportPreview] = useState<ReturnType<typeof parseQuestionsBulk> | null>(null);
  const [importParsing, setImportParsing] = useState(false);
  const [importEngineLabel, setImportEngineLabel] = useState<'worker' | 'main' | null>(null);

  // CBT live local draft mirror (avoids SQLite write race on rapid keystrokes)
  const storedSession = cbtDraft.items[0];
  const [localSess, setLocalSess] = useState<ActiveCbtSession | null>(null);
  const [recoveredNotice, setRecoveredNotice] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [lastResult, setLastResult] = useState<SavedAttempt | null>(null);
  const [showMaskedSource, setShowMaskedSource] = useState(false);
  const [revealedSourceIds, setRevealedSourceIds] = useState<Record<string, boolean>>({});
  const [relatedTheoryByQ, setRelatedTheoryByQ] = useState<Record<string, Array<{ id: string; title: string; content: string; formulas: string[]; lectureLabel: string; sourcePages: number[] }>>>({});
  const saveTimerRef = useRef<number | null>(null);
  const autoSubmittedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (storedSession && !localSess) {
      setLocalSess(storedSession.data);
      setRecoveredNotice(true);
      autoSubmittedRef.current = false;
    } else if (!storedSession && localSess && !saveTimerRef.current) {
      setLocalSess(null);
    }
  }, [storedSession, localSess]);

  useEffect(() => {
    void setContinuation({ route: 'practice', label: 'Practice & CBT', detail: `Tab: ${tab}` });
  }, [tab, setContinuation]);

  useEffect(() => {
    if (!localSess) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [localSess]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const persistSession = (next: ActiveCbtSession, immediate = false) => {
    setLocalSess(next);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const id = storedSession?.id ?? 'active-session';
    if (immediate) {
      void cbtDraft.upsert(next, id);
    } else {
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void cbtDraft.upsert(next, id);
      }, 280);
    }
  };

  const validQuestionMap = useMemo(() => {
    const map = new Map<string, QuestionRecord>();
    for (const q of questions.items) map.set(q.id, q.data);
    return map;
  }, [questions.items]);

  const subjects = useMemo(() => Array.from(new Set(questions.items.map((q) => q.data.subject))), [questions.items]);
  const chapters = useMemo(() => Array.from(new Set(questions.items.map((q) => q.data.chapter))), [questions.items]);
  const topics = useMemo(() => Array.from(new Set(questions.items.map((q) => q.data.topic))), [questions.items]);

  const filteredQuestions = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return questions.items.filter((q) => {
      if (filterSub !== 'all' && q.data.subject !== filterSub) return false;
      if (filterType !== 'all' && q.data.type !== filterType) return false;
      if (filterDiff !== 'all' && q.data.difficulty !== filterDiff) return false;
      if (needle) {
        const hay = `${q.data.stem} ${q.data.subject} ${q.data.chapter} ${q.data.topic} ${q.data.source}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [questions.items, filterSub, filterType, filterDiff, searchQuery]);

  const weakTopics = useMemo(() => {
    const last = attempts.items[attempts.items.length - 1]?.data.metrics;
    if (!last?.topicBreakdown) return [];
    return last.topicBreakdown.filter((t) => t.accuracyPct < 60 && t.incorrect > 0).map((t) => t.key);
  }, [attempts.items]);

  const unresolvedMistakeIds = useMemo(
    () => mistakes.items.filter((m) => !m.data.resolved).map((m) => m.data.questionId),
    [mistakes.items]
  );

  const mistakePatterns = useMemo(() => {
    const counts = new Map<MistakeCategory, number>();
    for (const m of mistakes.items) {
      if (!m.data.resolved) counts.set(m.data.category, (counts.get(m.data.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [mistakes.items]);

  const filteredMistakes = useMemo(
    () =>
      mistakes.items.filter((m) => {
        if (mistakeFilter === 'open' && m.data.resolved) return false;
        if (mistakeFilter === 'resolved' && !m.data.resolved) return false;
        if (mistakeCatFilter !== 'all' && m.data.category !== mistakeCatFilter) return false;
        return true;
      }),
    [mistakes.items, mistakeFilter, mistakeCatFilter]
  );

  const sortedAttempts = useMemo(
    () => [...attempts.items].sort((a, b) => b.data.finishedAt.localeCompare(a.data.finishedAt)),
    [attempts.items]
  );

  const resetForm = () => {
    setEditingId(null);
    setQStem('');
    setQSolution('');
    setQExplanation('');
    setQNotes('');
    setQSubtopic('');
    setQYear('');
    setQSession('');
    setQShift('');
    setFormError(null);
  };

  const handleTypeChange = (nextType: QuestionType) => {
    setQType(nextType);
    if (nextType === 'true-false') {
      setQOptions('True, False');
      if (qAnswer !== 'True' && qAnswer !== 'False') setQAnswer('True');
    } else if (nextType === 'numerical' || nextType === 'integer') {
      if (!Number.isFinite(Number(qAnswer))) setQAnswer('0');
    } else if (nextType === 'match-matrix') {
      if (!qAnswer.includes('-')) setQAnswer('A-1,B-2');
    } else if (OPTION_TYPES.has(nextType) && !qOptions.trim()) {
      setQOptions('A: , B: , C: , D: ');
    }
  };

  const startEdit = (q: QuestionRecord) => {
    setEditingId(q.id);
    setQType(q.type);
    setQSubject(q.subject);
    setQChapter(q.chapter);
    setQTopic(q.topic);
    setQSubtopic(q.subtopic ?? '');
    setQDiff(q.difficulty);
    setQStem(q.stem);
    setQOptions(q.options.join(', '));
    setQAnswer(q.correctAnswer);
    setQMarksPos(String(q.marksPositive));
    setQMarksNeg(String(q.marksNegative));
    setQExpSec(String(q.expectedSeconds));
    setQSolution(q.solution);
    setQExplanation(q.explanation ?? '');
    setQNotes(q.userNotes ?? '');
    setQSource(q.source);
    setQLicense(q.license);
    setQPyq(q.isPyq);
    setQYear(q.pyqYear ? String(q.pyqYear) : '');
    setQSession(q.session ?? '');
    setQShift(q.shift ?? '');
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadDemoFixtures = async () => {
    for (const q of DEMO_FIXTURE_QUESTIONS) {
      await questions.upsert(q, q.id);
    }
    notifyToast('Loaded 3 explicitly tagged format demo questions (NOT real PYQs).', 'success');
  };

  const saveQuestion = async () => {
    if (!qStem.trim()) {
      setFormError('Question stem is required.');
      return;
    }
    if (!qAnswer.trim()) {
      setFormError('Correct answer (or keyword rubric for subjective items) is required.');
      return;
    }
    if ((qType === 'numerical' || qType === 'integer') && !Number.isFinite(Number(qAnswer.trim()))) {
      setFormError('Numerical / integer question requires a finite numeric answer.');
      return;
    }
    if (qPyq && (!qSource.trim() || qSource.trim() === 'Personal Practice Notes')) {
      setFormError('PYQ items must cite an official exam source (do not fabricate PYQs).');
      return;
    }
    setFormError(null);
    const id = editingId ?? `q-${crypto.randomUUID()}`;
    const opts = OPTION_TYPES.has(qType)
      ? qOptions.split(',').map((s) => s.trim()).filter(Boolean)
      : qType === 'true-false'
        ? ['True', 'False']
        : [];
    const record: QuestionRecord = {
      id,
      type: qType,
      examId: 'custom',
      subject: qSubject.trim() || 'General',
      chapter: qChapter.trim() || 'General',
      topic: qTopic.trim() || 'General',
      subtopic: qSubtopic.trim() || undefined,
      difficulty: qDiff,
      stem: qStem.trim(),
      options: opts,
      correctAnswer: qAnswer.trim(),
      tolerance: 0.01,
      solution: qSolution.trim(),
      explanation: qExplanation.trim() || undefined,
      userNotes: qNotes.trim() || undefined,
      tags: [],
      marksPositive: Number(qMarksPos) || 4,
      marksNegative: Number.isFinite(Number(qMarksNeg)) ? Number(qMarksNeg) : (qType === 'numerical' ? 0 : -1),
      markingPartial: qType === 'multi-msq',
      expectedSeconds: Math.max(10, Number(qExpSec) || 120),
      source: qSource.trim() || 'Unspecified',
      license: qLicense.trim() || 'Personal',
      isPyq: qPyq,
      pyqYear: qYear ? Number(qYear) : undefined,
      session: qSession.trim() || undefined,
      shift: qShift.trim() || undefined,
      createdAt: new Date().toISOString()
    };
    await questions.upsert(record, id);
    resetForm();
    notifyToast(editingId ? 'Question updated locally.' : 'Question saved locally.', 'success');
  };

  const startMock = async (subsetIds?: string[], title?: string, modeOverride?: PracticeMode) => {
    const mode = modeOverride ?? practiceMode;
    let ids: string[];
    if (subsetIds) {
      ids = subsetIds.filter((id) => validQuestionMap.has(id));
    } else {
      const selected = selectPracticeSet({
        questions: questions.items.map((q) => q.data),
        mode,
        subject: filterSub,
        unresolvedMistakeIds,
        weakTopics
      });
      ids = selected.map((q) => q.id);
    }
    if (ids.length === 0) {
      notifyToast(`No questions match "${mode}" mode. Add or load demo fixtures first.`, 'error');
      return;
    }
    const now = Date.now();
    const durationMin = Math.max(1, Number(customMinutes) || Math.ceil(ids.length * 2));
    const fresh: ActiveCbtSession = {
      title: title ?? `${mode.replace(/-/g, ' ')} mock`,
      mode,
      markingPresetId,
      questionIds: ids,
      answers: {},
      marked: {},
      visited: { [ids[0]!]: true },
      timeByQuestion: {},
      currentIndex: 0,
      startedAt: now,
      lastQuestionEnteredAt: now,
      durationSec: Math.max(60, durationMin * 60)
    };
    autoSubmittedRef.current = false;
    setRecoveredNotice(false);
    setLastResult(null);
    await cbtDraft.upsert(fresh, 'active-session');
    setLocalSess(fresh);
    setTab('cbt');
  };

  const jumpToQuestion = (nextIndex: number) => {
    if (!localSess || nextIndex < 0 || nextIndex >= localSess.questionIds.length) return;
    const now = Date.now();
    const curId = localSess.questionIds[localSess.currentIndex]!;
    const elapsedDelta = Math.max(0, Math.round((now - localSess.lastQuestionEnteredAt) / 1000));
    const nextId = localSess.questionIds[nextIndex]!;
    persistSession(
      {
        ...localSess,
        currentIndex: nextIndex,
        lastQuestionEnteredAt: now,
        visited: { ...localSess.visited, [nextId]: true },
        timeByQuestion: {
          ...localSess.timeByQuestion,
          [curId]: (localSess.timeByQuestion[curId] ?? 0) + elapsedDelta
        }
      },
      true
    );
  };

  const submitMock = async (auto = false) => {
    if (!localSess || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const now = Date.now();
    const curId = localSess.questionIds[localSess.currentIndex]!;
    const finalDelta = Math.max(0, Math.round((now - localSess.lastQuestionEnteredAt) / 1000));
    const finalTimeMap: Record<string, number> = {
      ...localSess.timeByQuestion,
      [curId]: (localSess.timeByQuestion[curId] ?? 0) + finalDelta
    };

    const preset = MARKING_PRESETS.find((p) => p.id === localSess.markingPresetId);
    const items: AttemptItem[] = [];
    const reviews: ReviewItem[] = [];

    for (const qId of localSess.questionIds) {
      const qRec = validQuestionMap.get(qId);
      if (!qRec) continue;
      const ans = localSess.answers[qId] ?? '';
      const override =
        preset && localSess.markingPresetId !== 'custom'
          ? { marksPositive: preset.positive, marksNegative: preset.negative, markingPartial: preset.partial }
          : undefined;
      const graded = gradePracticeSubmission(qRec, ans, override);
      const tSpent = finalTimeMap[qId] ?? 0;
      const srcMeta = extractSourceMetaFromTags(qRec.tags);

      // Persist per-question attempt history for retry & analytics
      const adapter = useAppStore.getState().adapter;
      const wsId = useAppStore.getState().activeWorkspaceId;
      if (adapter) {
        await recordQuestionAttempt(adapter, wsId, {
          questionId: qId,
          submittedAnswer: ans,
          status: graded.status,
          marks: graded.marks,
          maxMarks: graded.maxMarks,
          timeSpentSeconds: tSpent,
          attemptedAt: new Date().toISOString(),
          sessionTitle: localSess.title
        });
      }

      // Questions awaiting answer verification are NEVER penalized or counted as incorrect!
      if (graded.status !== 'awaiting-verification') {
        items.push({
          questionId: qId,
          subject: qRec.subject,
          chapter: qRec.chapter,
          topic: qRec.topic,
          difficulty: qRec.difficulty,
          answer: ans,
          markedForReview: Boolean(localSess.marked[qId]),
          timeSpentSeconds: tSpent,
          expectedSeconds: qRec.expectedSeconds,
          status: graded.status,
          marks: graded.marks,
          maxMarks: graded.maxMarks
        });
      }

      reviews.push({
        questionId: qId,
        stem: qRec.stem,
        subject: qRec.subject,
        chapter: qRec.chapter,
        lectureLabel: srcMeta.lectureLabel,
        userAnswer: ans || '—',
        correctAnswer: graded.status === 'awaiting-verification' ? 'Awaiting verification' : qRec.correctAnswer,
        solution: qRec.solution || qRec.explanation || '',
        source: qRec.source,
        sourceDocumentId: srcMeta.sourceDocumentId,
        sourcePages: srcMeta.sourcePages,
        status: graded.status,
        marks: graded.marks,
        timeSpentSeconds: tSpent
      });

      if (graded.status === 'awaiting-verification') continue;

      const existing = mistakes.items.find((m) => m.data.questionId === qId);
      if (graded.status === 'incorrect' || graded.status === 'partial') {
        await mistakes.upsert(
          {
            questionId: qId,
            stem: qRec.stem,
            subject: qRec.subject,
            category: existing?.data.category ?? (graded.status === 'partial' ? 'incomplete-msq' : 'concept-gap'),
            note: existing?.data.note ?? '',
            conceptLink: existing?.data.conceptLink,
            nextReviewDate: existing?.data.nextReviewDate,
            repeats: (existing?.data.repeats ?? 0) + 1,
            retryWins: existing?.data.retryWins ?? 0,
            resolved: false
          },
          existing?.id
        );
      } else if (graded.status === 'correct' && existing && !existing.data.resolved) {
        const wins = (existing.data.retryWins ?? 0) + 1;
        await mistakes.upsert(
          { ...existing.data, retryWins: wins, resolved: wins >= 1 },
          existing.id
        );
      }
    }

    const prevAttempt = sortedAttempts[0]?.data.metrics ?? null;
    const metrics = computePostTestMetrics(items, prevAttempt);
    const saved: SavedAttempt = {
      title: localSess.title,
      finishedAt: new Date().toISOString(),
      metrics,
      reviews
    };
    await attempts.upsert(saved);
    if (storedSession) await cbtDraft.remove(storedSession.id);
    setLocalSess(null);
    setRecoveredNotice(false);
    setLastResult(saved);
    notifyToast(
      auto
        ? `Time expired — auto-submitted. Score: ${metrics.score}/${metrics.maxScore}.`
        : `Mock submitted. Score: ${metrics.score}/${metrics.maxScore}.`,
      'success'
    );
  };

  const remainingSec = localSess
    ? Math.max(0, localSess.durationSec - Math.floor((nowTick - localSess.startedAt) / 1000))
    : 0;

  useEffect(() => {
    if (localSess && remainingSec === 0 && !autoSubmittedRef.current) {
      void submitMock(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSess, remainingSec]);

  const discardSession = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (storedSession) await cbtDraft.remove(storedSession.id);
    setLocalSess(null);
    setRecoveredNotice(false);
    notifyToast('Active CBT session discarded.', 'success');
  };

  const handleFileImport = (file: File | undefined) => {
    if (!file) return;
    if (file.name.endsWith('.csv')) setImportFormat('csv');
    else if (file.name.endsWith('.md') || file.name.endsWith('.markdown')) setImportFormat('markdown');
    else setImportFormat('json');
    const reader = new FileReader();
    reader.onload = () => setImportText(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  const runBulkValidation = async () => {
    const existingStems = questions.items.map((q) => q.data.stem);
    setImportParsing(true);
    try {
      if (typeof Worker !== 'undefined') {
        const res = await new Promise<ReturnType<typeof parseQuestionsBulk>>((resolve, reject) => {
          const worker = new Worker(
            new URL('../../../../packages/core/src/bulkImportWorker.ts', import.meta.url),
            { type: 'module' }
          );
          const id = Date.now();
          const timer = window.setTimeout(() => {
            worker.terminate();
            reject(new Error('Worker timeout'));
          }, 15_000);
          worker.onmessage = (ev: MessageEvent<{ id: number; type: string; valid: QuestionRecord[]; errors: string[]; duplicates: number; duplicateStems: string[] }>) => {
            if (ev.data?.id !== id) return;
            window.clearTimeout(timer);
            worker.terminate();
            if (ev.data.type === 'error') reject(new Error(ev.data.errors[0] ?? 'Worker parse error'));
            else resolve({ valid: ev.data.valid, errors: ev.data.errors, duplicates: ev.data.duplicates, duplicateStems: ev.data.duplicateStems });
          };
          worker.onerror = (e) => {
            window.clearTimeout(timer);
            worker.terminate();
            reject(new Error(e.message || 'Worker unavailable'));
          };
          worker.postMessage({ type: 'parse', id, format: importFormat, raw: importText, existingStems });
        });
        setImportPreview(res);
        setImportEngineLabel('worker');
        return;
      }
    } catch {
      // Fallback cleanly to main-thread parser
    } finally {
      setImportParsing(false);
    }
    setImportPreview(parseQuestionsBulk(importText, importFormat, existingStems));
    setImportEngineLabel('main');
  };

  const commitImport = async () => {
    if (!importPreview) return;
    const existingSet = new Set(questions.items.map((q) => q.data.stem.trim().toLowerCase()));
    const seenBatch = new Set<string>();
    let committed = 0;
    for (const q of importPreview.valid) {
      const k = q.stem.trim().toLowerCase();
      if (skipDuplicates && (existingSet.has(k) || seenBatch.has(k))) continue;
      seenBatch.add(k);
      await questions.upsert(q, q.id);
      committed++;
    }
    setImportPreview(null);
    setImportText('');
    notifyToast(`Imported ${committed} validated questions.`, 'success');
  };

  if (questions.loading && questions.items.length === 0) {
    return <StateLoading label="Loading Question Bank…" />;
  }

  const currentQ = localSess ? validQuestionMap.get(localSess.questionIds[localSess.currentIndex] ?? '') : undefined;
  const safeCurrentQ = currentQ ? sanitizeQuestionForPractice(currentQ) : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <FileQuestion size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 3 · KaTeX &amp; CBT Engine</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Practice &amp; CBT
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.88rem' }}>
              14 question types, 12 practice modes, quote-aware bulk import, crash-safe CBT, 18 real metrics.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" onClick={() => void loadDemoFixtures()}>
            <Plus size={14} strokeWidth={1.75} /> Load Demo Fixtures
          </Button>
          <Button variant="primary" size="sm" onClick={() => void startMock()}>
            <Play size={14} strokeWidth={1.75} /> Start CBT Mock
          </Button>
        </div>
      </header>

      <AnimatedTabs
        layoutGroup="practice-tabs"
        ariaLabel="Practice sections"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'bank', label: 'Question Bank', count: questions.items.length },
          { id: 'auto-bank', label: 'Auto Bank' },
          { id: 'cbt', label: localSess ? 'CBT (Active)' : 'CBT Mock' },
          { id: 'mistakes', label: 'Mistakes', count: unresolvedMistakeIds.length },
          { id: 'import', label: 'Bulk Import' }
        ]}
      />

      {tab === 'auto-bank' && (
        <Suspense fallback={<StateLoading label="Loading Intelligent Question Bank…" />}>
          <AutoQuestionBankPanel
            questions={questions.items.map((q) => q.data)}
            onSynced={() => questions.refresh()}
            onLaunchPractice={(ids, title) => void startMock(ids, title, 'custom')}
          />
        </Suspense>
      )}

      {tab === 'bank' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16}>
            <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 10 }}>Practice Mode Launcher (All 12 Modes)</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8, alignItems: 'center' }}>
              <Select aria-label="Practice mode" value={practiceMode} onChange={(e) => setPracticeMode(e.target.value as PracticeMode)}>
                {PRACTICE_MODES.map((m) => <option key={m} value={m}>{m.replace(/-/g, ' ')}</option>)}
              </Select>
              <Select aria-label="Marking preset" value={markingPresetId} onChange={(e) => setMarkingPresetId(e.target.value)}>
                {MARKING_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                <option value="custom">Use per-question marks</option>
              </Select>
              <Input aria-label="Mock duration minutes" type="number" min={1} max={360} value={customMinutes} onChange={(e) => setCustomMinutes(e.target.value)} placeholder="Duration (min)" />
              <Button variant="primary" size="sm" onClick={() => void startMock()}>
                <Play size={14} strokeWidth={1.75} /> Launch Mode
              </Button>
            </div>
          </Card>

          <Card padding={16}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                {editingId ? 'Edit Question' : 'Add Question'} <span className="sx-mono" style={{ fontWeight: 400, fontSize: '0.75rem', color: 'var(--sx-text-muted)' }}>($x^2$ KaTeX)</span>
              </div>
              {editingId && (
                <Button size="sm" variant="ghost" onClick={resetForm}>
                  <X size={14} strokeWidth={1.75} /> Cancel Edit
                </Button>
              )}
            </div>
            {formError && <div style={{ marginBottom: 10 }}><StateError title="Validation error" detail={formError} /></div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <Select aria-label="Question type" value={qType} onChange={(e) => handleTypeChange(e.target.value as QuestionType)}>
                {QUESTION_TYPES.map((qt) => <option key={qt} value={qt}>{qt}</option>)}
              </Select>
              <Input aria-label="Subject" placeholder="Subject" value={qSubject} onChange={(e) => setQSubject(e.target.value)} />
              <Input aria-label="Chapter" placeholder="Chapter" value={qChapter} onChange={(e) => setQChapter(e.target.value)} />
              <Input aria-label="Topic" placeholder="Topic" value={qTopic} onChange={(e) => setQTopic(e.target.value)} />
              <Select aria-label="Difficulty" value={qDiff} onChange={(e) => setQDiff(e.target.value as 'easy' | 'medium' | 'hard')}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
              <Input aria-label="Correct answer" placeholder={qType === 'match-matrix' ? 'A-1,B-2' : 'Answer (B / 8 / A,C)'} value={qAnswer} onChange={(e) => setQAnswer(e.target.value)} />
              <Input aria-label="Positive marks" type="number" step="0.5" placeholder="+Marks" value={qMarksPos} onChange={(e) => setQMarksPos(e.target.value)} />
              <Input aria-label="Negative marks" type="number" step="0.25" placeholder="-Marks" value={qMarksNeg} onChange={(e) => setQMarksNeg(e.target.value)} />
              <Input aria-label="Expected seconds" type="number" min={10} placeholder="Target sec" value={qExpSec} onChange={(e) => setQExpSec(e.target.value)} />
              <Input aria-label="Source attribution" placeholder="Source" value={qSource} onChange={(e) => setQSource(e.target.value)} />
              <Input aria-label="License" placeholder="License" value={qLicense} onChange={(e) => setQLicense(e.target.value)} />
              <Input aria-label="Subtopic" placeholder="Subtopic (opt)" value={qSubtopic} onChange={(e) => setQSubtopic(e.target.value)} />
            </div>
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Input aria-label="Question stem" placeholder="Question stem (supports $...$ KaTeX math)…" value={qStem} onChange={(e) => setQStem(e.target.value)} />
              {OPTION_TYPES.has(qType) && (
                <Input aria-label="Options" placeholder="A: ..., B: ..., C: ..., D: ..." value={qOptions} onChange={(e) => setQOptions(e.target.value)} />
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                <Input aria-label="Solution" placeholder="Solution / derivation (supports $...$)" value={qSolution} onChange={(e) => setQSolution(e.target.value)} />
                <Input aria-label="User notes" placeholder="Personal note (optional)" value={qNotes} onChange={(e) => setQNotes(e.target.value)} />
              </div>
              {qPyq && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                  <Input aria-label="PYQ Year" type="number" placeholder="Year (e.g. 2024)" value={qYear} onChange={(e) => setQYear(e.target.value)} />
                  <Input aria-label="PYQ Session" placeholder="Session (e.g. Jan)" value={qSession} onChange={(e) => setQSession(e.target.value)} />
                  <Input aria-label="PYQ Shift" placeholder="Shift (e.g. Shift 1)" value={qShift} onChange={(e) => setQShift(e.target.value)} />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
                  <input type="checkbox" checked={qPyq} onChange={(e) => setQPyq(e.target.checked)} />
                  Mark as PYQ (must cite official source)
                </label>
                <Button variant="primary" size="sm" onClick={() => void saveQuestion()}>
                  {editingId ? <Check size={14} strokeWidth={1.75} /> : <Plus size={14} strokeWidth={1.75} />}
                  {editingId ? 'Update Question' : 'Save Question'}
                </Button>
              </div>
            </div>
          </Card>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 320 }}>
              <Search size={14} strokeWidth={1.75} aria-hidden="true" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--sx-text-muted)' }} />
              <Input aria-label="Search questions" placeholder="Search stem, topic, source…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{ paddingLeft: 32, width: '100%' }} />
            </div>
            <Select aria-label="Filter by subject" value={filterSub} onChange={(e) => setFilterSub(e.target.value)}>
              <option value="all">All subjects</option>
              {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select aria-label="Filter by type" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="all">All 14 types</option>
              {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
            <Select aria-label="Filter by difficulty" value={filterDiff} onChange={(e) => setFilterDiff(e.target.value)}>
              <option value="all">All difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
            <span className="sx-mono sx-tabular" style={{ fontSize: '0.75rem', color: 'var(--sx-text-muted)' }}>
              {filteredQuestions.length} shown · {chapters.length} ch · {topics.length} topics
            </span>
          </div>

          {filteredQuestions.length === 0 ? (
            <StateEmpty
              title="No questions match"
              description="Import your own JSON/CSV/Markdown questions, add one above, or load the explicitly tagged 3-item format demo set."
              actionLabel="Load Demo Fixtures"
              onAction={() => void loadDemoFixtures()}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredQuestions.slice(0, bankLimit).map((item) => (
                <Card key={item.id} padding={16}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                        <Badge tone="accent">{item.data.type}</Badge>
                        <Badge>{item.data.subject} · {item.data.chapter}</Badge>
                        <Badge>{item.data.difficulty}</Badge>
                        <Badge tone={item.data.source.includes('Demo') ? 'warning' : 'success'}>{item.data.source}</Badge>
                      </div>
                      <div style={{ fontSize: '0.94rem', lineHeight: 1.55 }}><MathText text={(item.data.tags ?? []).includes('auto-extracted') ? sanitizeQuestionForPractice(item.data).stem : item.data.stem} /></div>
                      {item.data.options.length > 0 && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 4, marginTop: 8, fontSize: '0.82rem', color: 'var(--sx-text-secondary)' }}>
                          {((item.data.tags ?? []).includes('auto-extracted') ? sanitizeQuestionForPractice(item.data).options : item.data.options).map((opt, i) => <div key={i}><MathText text={opt} /></div>)}
                        </div>
                      )}
                      {item.data.userNotes && (
                        <div style={{ marginTop: 6, fontSize: '0.78rem', color: 'var(--sx-text-muted)' }}>Note: {item.data.userNotes}</div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <Button size="sm" variant="ghost" aria-label="Edit question" onClick={() => startEdit(item.data)}>
                        <Pencil size={14} strokeWidth={1.75} />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="Delete question" onClick={() => void questions.remove(item.id)}>
                        <Trash2 size={14} strokeWidth={1.75} />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
              {filteredQuestions.length > bankLimit && (
                <Button size="sm" onClick={() => setBankLimit((n) => n + 50)}>
                  Load 50 More ({filteredQuestions.length - bankLimit} remaining)
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'cbt' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {recoveredNotice && localSess && (
            <div className="sx-state-banner" style={{ borderColor: 'var(--sx-status-info)', color: 'var(--sx-text-primary)' }}>
              <Clock size={14} strokeWidth={1.75} style={{ color: 'var(--sx-status-info)' }} />
              <span>Recovered active CBT session from local autosave. Per-question timing resumed.</span>
              <Button size="sm" variant="ghost" onClick={() => setRecoveredNotice(false)} aria-label="Dismiss notice">
                <X size={14} strokeWidth={1.75} />
              </Button>
            </div>
          )}

          {localSess && safeCurrentQ ? (
            <div className="sx-cbt-grid">
              <Card padding={20}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingBottom: 12, marginBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
                  <div>
                    <span className="sx-eyebrow">{localSess.title} · Autosaved · {localSess.mode}</span>
                    <div style={{ fontWeight: 600 }}>Question {localSess.currentIndex + 1} of {localSess.questionIds.length} · <span className="sx-mono" style={{ fontSize: '0.78rem', color: 'var(--sx-text-muted)' }}>{safeCurrentQ.type}</span></div>
                  </div>
                  <div className="sx-mono sx-tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '1.1rem', fontWeight: 600, color: remainingSec < 60 ? 'var(--sx-status-danger)' : 'var(--sx-accent-primary)' }}>
                    <Clock size={15} strokeWidth={1.75} />
                    {String(Math.floor(remainingSec / 60)).padStart(2, '0')}:{String(remainingSec % 60).padStart(2, '0')}
                  </div>
                </div>

                {/* Hidden-answer assurance & optional masked source page toggle (M5) */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
                  <Badge tone="success">Answer &amp; Solution Hidden Until Submit</Badge>
                  {safeCurrentQ.answerUnavailable && (
                    <Badge tone="warning">Answer Unavailable — Awaiting Verification (0 penalty)</Badge>
                  )}
                  {safeCurrentQ.sourceDocumentId && safeCurrentQ.sourcePages.length > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => setShowMaskedSource((v) => !v)}>
                      {showMaskedSource ? 'Hide Source Page' : 'View Source Page (Answers Masked)'}
                    </Button>
                  )}
                </div>

                {showMaskedSource && safeCurrentQ.sourceDocumentId && safeCurrentQ.sourcePages[0] && (
                  <Suspense fallback={<StateLoading label="Loading masked source page…" />}>
                    <MaskedSourceCropPanel
                      documentId={safeCurrentQ.sourceDocumentId}
                      pageNumber={safeCurrentQ.sourcePages[0]}
                      masked
                    />
                  </Suspense>
                )}

                {/* Multi-Section Navigation & Time Allocation Bar (REQ-090) */}
                {(() => {
                  const sections = new Map<string, { firstIdx: number; count: number; spentSec: number }>();
                  localSess.questionIds.forEach((qid, idx) => {
                    const subj = validQuestionMap.get(qid)?.subject ?? 'General';
                    const prev = sections.get(subj);
                    const spent = localSess.timeByQuestion[qid] ?? 0;
                    if (!prev) sections.set(subj, { firstIdx: idx, count: 1, spentSec: spent });
                    else { prev.count++; prev.spentSec += spent; }
                  });
                  if (sections.size <= 1) return null;
                  const perSectionBudget = Math.floor(localSess.durationSec / sections.size);
                  return (
                    <div role="group" aria-label="Exam sections" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                      {Array.from(sections.entries()).map(([subj, info]) => {
                        const isCur = safeCurrentQ.subject === subj;
                        const secLeft = Math.max(0, perSectionBudget - info.spentSec);
                        return (
                          <Button
                            key={subj}
                            size="sm"
                            variant={isCur ? 'primary' : 'ghost'}
                            onClick={() => jumpToQuestion(info.firstIdx)}
                          >
                            {subj} ({info.count}) · {Math.floor(secLeft / 60)}:{String(secLeft % 60).padStart(2, '0')}
                          </Button>
                        );
                      })}
                    </div>
                  );
                })()}

                <div style={{ fontSize: '1rem', lineHeight: 1.65, marginBottom: 14 }}>
                  <MathText text={safeCurrentQ.stem} />
                </div>

                {(safeCurrentQ.options.length > 0 || safeCurrentQ.type === 'true-false') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                    {(safeCurrentQ.options.length > 0 ? safeCurrentQ.options : ['True', 'False']).map((opt, oi) => {
                      const key = safeCurrentQ.type === 'true-false' ? opt : extractOptionKey(opt, oi);
                      const cur = localSess.answers[safeCurrentQ.id] ?? '';
                      const isSelected = safeCurrentQ.type === 'multi-msq'
                        ? cur.split(',').filter(Boolean).includes(key)
                        : cur.toLowerCase() === key.toLowerCase();
                      return (
                        <button
                          key={oi}
                          type="button"
                          className="sx-cmd-item"
                          aria-selected={isSelected}
                          style={{ borderColor: isSelected ? 'var(--sx-accent-primary)' : 'var(--sx-border-hairline)' }}
                          onClick={() => {
                            let nextVal = key;
                            if (safeCurrentQ.type === 'multi-msq') {
                              const set = new Set(cur.split(',').filter(Boolean));
                              if (set.has(key)) set.delete(key);
                              else set.add(key);
                              nextVal = Array.from(set).sort().join(',');
                            }
                            persistSession({ ...localSess, answers: { ...localSess.answers, [safeCurrentQ.id]: nextVal } }, true);
                          }}
                        >
                          <MathText text={opt} />
                          {isSelected && <Check size={14} strokeWidth={2} style={{ color: 'var(--sx-accent-primary)', flexShrink: 0 }} />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {SUBJECTIVE_TYPES.has(safeCurrentQ.type) ? (
                  <textarea
                    aria-label="Subjective answer"
                    rows={5}
                    placeholder="Write your structured answer (self-graded; zero auto negative penalty)…"
                    className="sx-input"
                    value={localSess.answers[safeCurrentQ.id] ?? ''}
                    onChange={(e) => persistSession({ ...localSess, answers: { ...localSess.answers, [safeCurrentQ.id]: e.target.value } })}
                    style={{ width: '100%', padding: 12, marginBottom: 14, resize: 'vertical' }}
                  />
                ) : (safeCurrentQ.options.length === 0 && safeCurrentQ.type !== 'true-false') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                    <Input
                      aria-label="Your answer"
                      placeholder={safeCurrentQ.type === 'match-matrix' ? 'e.g. A-2, B-1' : 'Enter numerical / equation answer…'}
                      value={localSess.answers[safeCurrentQ.id] ?? ''}
                      onChange={(e) => persistSession({ ...localSess, answers: { ...localSess.answers, [safeCurrentQ.id]: e.target.value } })}
                      style={{ maxWidth: 320 }}
                    />
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {QUICK_MATH_TOKENS.map((tok) => (
                        <Button
                          key={tok}
                          size="sm"
                          variant="ghost"
                          aria-label={`Insert math token ${tok.trim()}`}
                          onClick={() => persistSession({ ...localSess, answers: { ...localSess.answers, [safeCurrentQ.id]: (localSess.answers[safeCurrentQ.id] ?? '') + tok } })}
                        >
                          {tok.trim()}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid var(--sx-border-hairline)' }}>
                  <Button size="sm" onClick={() => persistSession({ ...localSess, marked: { ...localSess.marked, [safeCurrentQ.id]: !localSess.marked[safeCurrentQ.id] } }, true)}>
                    <Flag size={14} strokeWidth={1.75} /> {localSess.marked[safeCurrentQ.id] ? 'Unmark Review' : 'Mark for Review'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { const a = { ...localSess.answers }; delete a[safeCurrentQ.id]; persistSession({ ...localSess, answers: a }, true); }}>
                    <RotateCcw size={14} strokeWidth={1.75} /> Clear
                  </Button>
                  <Button size="sm" disabled={localSess.currentIndex === 0} onClick={() => jumpToQuestion(localSess.currentIndex - 1)}>Prev</Button>
                  <Button size="sm" disabled={localSess.currentIndex >= localSess.questionIds.length - 1} onClick={() => jumpToQuestion(localSess.currentIndex + 1)}>Save &amp; Next</Button>
                  <Button size="sm" variant="primary" style={{ marginLeft: 'auto' }} onClick={() => void submitMock(false)}>Submit Mock</Button>
                </div>
              </Card>

              <Card padding={14}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="sx-eyebrow">Question Palette</span>
                  <Button size="sm" variant="ghost" aria-label="Discard active mock" onClick={() => void discardSession()}>
                    <Trash2 size={14} strokeWidth={1.75} />
                  </Button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  {localSess.questionIds.map((id, idx) => {
                    const answered = Boolean(localSess.answers[id]?.trim());
                    const marked = Boolean(localSess.marked[id]);
                    const visited = Boolean(localSess.visited[id]);
                    const isCur = idx === localSess.currentIndex;
                    const label = marked && answered ? 'Answered & Marked' : marked ? 'Marked' : answered ? 'Answered' : visited ? 'Visited' : 'Not Visited';
                    const bg = answered && marked
                      ? 'var(--sx-accent-soft)'
                      : marked
                        ? 'rgba(228,163,72,0.16)'
                        : answered
                          ? 'rgba(98,197,143,0.18)'
                          : 'var(--sx-bg-subtle)';
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={`Question ${idx + 1}: ${label}`}
                        aria-current={isCur ? 'step' : undefined}
                        onClick={() => jumpToQuestion(idx)}
                        className="sx-mono sx-tabular"
                        style={{
                          height: 36,
                          borderRadius: 'var(--sx-radius-sm)',
                          border: `1px solid ${isCur ? 'var(--sx-accent-primary)' : 'var(--sx-border-subtle)'}`,
                          background: bg,
                          color: 'var(--sx-text-primary)',
                          fontSize: '0.78rem',
                          fontWeight: isCur ? 700 : 500,
                          cursor: 'pointer'
                        }}
                      >
                        {idx + 1}{marked ? '•' : ''}
                      </button>
                    );
                  })}
                </div>
                <div style={{ marginTop: 12, fontSize: '0.72rem', color: 'var(--sx-text-muted)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span>Answered: {Object.values(localSess.answers).filter((v) => v.trim()).length}</span>
                  <span>Marked (•): {Object.values(localSess.marked).filter(Boolean).length}</span>
                  <span>Visited: {Object.values(localSess.visited).filter(Boolean).length}</span>
                </div>
              </Card>
            </div>
          ) : localSess && !currentQ ? (
            <StateError title="Active session references missing questions" detail="Some questions in this saved mock were deleted. Discard it to start a new session." />
          ) : lastResult ? (
            <Card padding={22}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <h2 className="sx-display" style={{ margin: 0, fontSize: '1.5rem' }}>Post-Test Analysis (18 Real Metrics)</h2>
                <div style={{ display: 'flex', gap: 6 }}>
                  {lastResult.metrics.deltaScore !== null && (
                    <Badge tone={lastResult.metrics.deltaScore >= 0 ? 'success' : 'danger'}>
                      Δ {lastResult.metrics.deltaScore >= 0 ? '+' : ''}{lastResult.metrics.deltaScore} pts vs prev
                    </Badge>
                  )}
                  <Badge tone="success">No Invented Percentile</Badge>
                </div>
              </div>
              <div className="sx-telemetry-strip" style={{ marginBottom: 14 }}>
                <div className="sx-telemetry-cell"><span className="sx-telemetry-label">Score</span><div className="sx-telemetry-value sx-tabular">{lastResult.metrics.score} / {lastResult.metrics.maxScore}</div><span className="sx-telemetry-sub">{lastResult.metrics.percentage}% · Attempt {lastResult.metrics.attemptRatePct}%</span></div>
                <div className="sx-telemetry-cell"><span className="sx-telemetry-label">Accuracy</span><div className="sx-telemetry-value sx-tabular">{lastResult.metrics.accuracyPct}%</div><span className="sx-telemetry-sub">{lastResult.metrics.correct}C · {lastResult.metrics.partial}P · {lastResult.metrics.incorrect}W · {lastResult.metrics.unattempted}U</span></div>
                <div className="sx-telemetry-cell"><span className="sx-telemetry-label">Marks Impact</span><div className="sx-telemetry-value sx-tabular">-{lastResult.metrics.negativeMarksLost}</div><span className="sx-telemetry-sub">+{lastResult.metrics.positiveMarksEarned} positive</span></div>
                <div className="sx-telemetry-cell"><span className="sx-telemetry-label">Time &amp; Loss</span><div className="sx-telemetry-value sx-tabular">{lastResult.metrics.avgTimePerQuestion}s/Q</div><span className="sx-telemetry-sub">Total {lastResult.metrics.totalTimeSeconds}s · Lost {lastResult.metrics.timeLostSeconds}s</span></div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, fontSize: '0.8rem' }}>
                <Badge>Avg Correct: {lastResult.metrics.avgTimeCorrect}s</Badge>
                <Badge>Avg Wrong: {lastResult.metrics.avgTimeIncorrect}s</Badge>
                <Badge tone={lastResult.metrics.carelessMistakes > 0 ? 'warning' : 'neutral'}>Careless: {lastResult.metrics.carelessMistakes}</Badge>
                <Badge tone={lastResult.metrics.conceptualMistakes > 0 ? 'danger' : 'neutral'}>Conceptual: {lastResult.metrics.conceptualMistakes}</Badge>
                <Badge>Guessing Pattern: {lastResult.metrics.guessingCount}</Badge>
              </div>
              <BreakdownTable
                title="Subject Breakdown"
                rows={lastResult.metrics.subjectBreakdown.map((sb) => ({
                  key: sb.subject,
                  score: sb.score,
                  maxScore: sb.maxScore,
                  correct: sb.correct,
                  incorrect: sb.incorrect,
                  unattempted: sb.unattempted,
                  accuracyPct: sb.accuracyPct
                }))}
              />
              <BreakdownTable title="Chapter Breakdown" rows={lastResult.metrics.chapterBreakdown ?? []} />
              <BreakdownTable title="Topic Breakdown" rows={lastResult.metrics.topicBreakdown ?? []} />
              <BreakdownTable title="Difficulty Breakdown" rows={lastResult.metrics.difficultyBreakdown ?? []} />

              {lastResult.reviews && lastResult.reviews.length > 0 && (
                <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--sx-border-hairline)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div className="sx-eyebrow">Question-by-Question Review</div>
                    {lastResult.reviews.some((r) => r.status === 'incorrect' || r.status === 'partial' || r.status === 'unattempted') && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const retryIds = lastResult.reviews!
                            .filter((r) => r.status === 'incorrect' || r.status === 'partial' || r.status === 'unattempted')
                            .map((r) => r.questionId);
                          void startMock(retryIds, `Retry: ${lastResult.title}`, 'custom');
                        }}
                      >
                        <RotateCcw size={13} strokeWidth={1.75} /> Retry Wrong / Skipped
                      </Button>
                    )}
                  </div>
                  {lastResult.reviews.map((rv, idx) => (
                    <div key={rv.questionId} style={{ padding: 12, borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-subtle)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 600 }}>
                          {rv.status === 'correct' ? <CheckCircle2 size={14} style={{ color: 'var(--sx-status-success)' }} /> : <AlertCircle size={14} style={{ color: rv.status === 'incorrect' ? 'var(--sx-status-danger)' : 'var(--sx-status-warning)' }} />}
                          Q{idx + 1} · {rv.status} ({rv.marks >= 0 ? `+${rv.marks}` : rv.marks})
                        </span>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className="sx-mono sx-tabular" style={{ fontSize: '0.75rem', color: 'var(--sx-text-muted)' }}>
                            You: {rv.userAnswer} · Key: {rv.correctAnswer} · {rv.timeSpentSeconds}s
                          </span>
                          <Button size="sm" variant="ghost" onClick={() => void startMock([rv.questionId], `Retry Q${idx + 1}`, 'custom')}>
                            <RotateCcw size={12} /> Retry
                          </Button>
                        </div>
                      </div>
                      <div style={{ fontSize: '0.88rem', marginBottom: rv.solution ? 6 : 0 }}><MathText text={rv.stem} /></div>
                      {rv.solution && <div style={{ fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}><strong>Teacher Explanation:</strong> <MathText text={rv.solution} /></div>}
                      {rv.source && (
                        <div className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)', marginTop: 6 }}>
                          Source: {rv.source}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                        {rv.sourceDocumentId && rv.sourcePages && rv.sourcePages[0] && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setRevealedSourceIds((prev) => ({ ...prev, [rv.questionId]: !prev[rv.questionId] }))}
                          >
                            {revealedSourceIds[rv.questionId] ? 'Hide Original Page' : `View Original Source (P${rv.sourcePages[0]})`}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (relatedTheoryByQ[rv.questionId]) {
                              setRelatedTheoryByQ((prev) => {
                                const next = { ...prev };
                                delete next[rv.questionId];
                                return next;
                              });
                              return;
                            }
                            void (async () => {
                              const adapter = useAppStore.getState().adapter;
                              const wsId = useAppStore.getState().activeWorkspaceId;
                              if (!adapter) return;
                              const [{ EXTRACTED_THEORY_COLLECTION }, { findRelatedTheoryForQuestion }] = await Promise.all([
                                import('@synadex/core/intelligence'),
                                import('@synadex/core/theory')
                              ]);
                              const rows = await adapter.listEntities(EXTRACTED_THEORY_COLLECTION, wsId);
                              const theoryItems = rows
                                .map((r) => {
                                  try {
                                    return JSON.parse(r.data_json);
                                  } catch {
                                    return null;
                                  }
                                })
                                .filter(Boolean);
                              const hits = findRelatedTheoryForQuestion(
                                { subject: rv.subject, chapter: rv.chapter, lectureLabel: rv.lectureLabel, stem: rv.stem },
                                theoryItems
                              );
                              setRelatedTheoryByQ((prev) => ({ ...prev, [rv.questionId]: hits }));
                            })();
                          }}
                        >
                          {relatedTheoryByQ[rv.questionId] ? 'Hide Related Theory' : 'Related Theory'}
                        </Button>
                      </div>
                      {rv.sourceDocumentId && rv.sourcePages && rv.sourcePages[0] && revealedSourceIds[rv.questionId] && (
                        <div style={{ marginTop: 6 }}>
                          <Suspense fallback={<StateLoading label="Loading source page…" />}>
                            <MaskedSourceCropPanel
                              documentId={rv.sourceDocumentId}
                              pageNumber={rv.sourcePages[0]}
                              masked={false}
                            />
                          </Suspense>
                        </div>
                      )}
                      {relatedTheoryByQ[rv.questionId] && (
                        <div style={{ marginTop: 8, padding: 10, borderRadius: 'var(--sx-radius-sm)', border: '1px dashed var(--sx-border-hairline)', fontSize: '0.78rem' }}>
                          {relatedTheoryByQ[rv.questionId]!.length === 0 ? (
                            <span style={{ color: 'var(--sx-text-muted)' }}>No linked lecture theory blocks found yet for this question.</span>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {relatedTheoryByQ[rv.questionId]!.map((th) => (
                                <div key={th.id}>
                                  <strong>{th.title}</strong>{' '}
                                  <span className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)' }}>
                                    ({th.lectureLabel}{th.sourcePages.length ? ` · P${th.sourcePages.join(',')}` : ''})
                                  </span>
                                  <div style={{ color: 'var(--sx-text-secondary)' }}><MathText text={th.content} /></div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : (
            <StateEmpty
              title="No active CBT session"
              description="Start a timed mock test from your Question Bank. Progress autosaves continuously for crash recovery."
              actionLabel="Start Mock Test"
              onAction={() => void startMock()}
            />
          )}

          {sortedAttempts.length > 0 && (
            <Card padding={16}>
              <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Past Mock History ({sortedAttempts.length})</div>
              <div style={{ overflowX: 'auto' }}>
                <table className="sx-table">
                  <thead><tr><th>Mock</th><th>Date</th><th>Score</th><th>Accuracy</th><th>Time</th><th>Action</th></tr></thead>
                  <tbody>
                    {sortedAttempts.slice(0, 10).map((a) => (
                      <tr key={a.id}>
                        <td>{a.data.title}</td>
                        <td className="sx-mono" style={{ fontSize: '0.75rem' }}>{new Date(a.data.finishedAt).toLocaleDateString()}</td>
                        <td className="sx-tabular">{a.data.metrics.score}/{a.data.metrics.maxScore} ({a.data.metrics.percentage}%)</td>
                        <td className="sx-tabular">{a.data.metrics.accuracyPct}%</td>
                        <td className="sx-tabular">{a.data.metrics.totalTimeSeconds}s</td>
                        <td><Button size="sm" variant="ghost" onClick={() => setLastResult(a.data)}>Inspect</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === 'mistakes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Select aria-label="Filter mistake status" value={mistakeFilter} onChange={(e) => setMistakeFilter(e.target.value as 'all' | 'open' | 'resolved')}>
                <option value="all">All mistakes</option>
                <option value="open">Unresolved only</option>
                <option value="resolved">Resolved only</option>
              </Select>
              <Select aria-label="Filter mistake category" value={mistakeCatFilter} onChange={(e) => setMistakeCatFilter(e.target.value as 'all' | MistakeCategory)}>
                <option value="all">All 10 categories</option>
                {MISTAKE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <Button size="sm" variant="primary" onClick={() => void startMock(unresolvedMistakeIds, 'Mistake Retry Session', 'mistake-based')}>
              <Play size={14} strokeWidth={1.75} /> Practice Unresolved ({unresolvedMistakeIds.length})
            </Button>
          </div>

          {mistakePatterns.length > 0 && (
            <Card padding={14}>
              <div className="sx-eyebrow" style={{ marginBottom: 6 }}>Recurring Error Patterns (Unresolved)</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {mistakePatterns.map(([cat, count]) => (
                  <Badge key={cat} tone="warning">{cat}: {count}</Badge>
                ))}
              </div>
            </Card>
          )}

          {filteredMistakes.length === 0 ? (
            <StateEmpty title="No matching mistakes" description="Incorrect CBT attempts are automatically logged here for classification, notes, and targeted retry." />
          ) : (
            filteredMistakes.map((m) => (
              <Card key={m.id} padding={14}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                      <Badge tone={m.data.resolved ? 'success' : 'danger'}>{m.data.resolved ? 'Resolved' : `Repeat ×${m.data.repeats}`}</Badge>
                      <Badge>{m.data.subject}</Badge>
                      {(m.data.retryWins ?? 0) > 0 && <Badge tone="success">Retry wins: {m.data.retryWins}</Badge>}
                    </div>
                    <div style={{ fontSize: '0.9rem', marginBottom: 8 }}><MathText text={m.data.stem} /></div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 6 }}>
                      <Input
                        aria-label="Mistake reflection note"
                        placeholder="Add reasoning / takeaway note…"
                        value={m.data.note}
                        onChange={(e) => void mistakes.upsert({ ...m.data, note: e.target.value }, m.id)}
                      />
                      <Input
                        aria-label="Linked concept"
                        placeholder="Linked concept (e.g. Work-Energy)"
                        value={m.data.conceptLink ?? ''}
                        onChange={(e) => void mistakes.upsert({ ...m.data, conceptLink: e.target.value }, m.id)}
                      />
                      <Input
                        aria-label="Revision date"
                        type="date"
                        value={m.data.nextReviewDate ?? ''}
                        onChange={(e) => void mistakes.upsert({ ...m.data, nextReviewDate: e.target.value }, m.id)}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                      <label style={{ fontSize: '0.74rem', color: 'var(--sx-text-muted)', cursor: 'pointer' }}>
                        Attach screenshot (≤250 KB):{' '}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (file.size > 250 * 1024) {
                              notifyToast('Screenshot must be ≤ 250 KB to keep local DB lean.', 'error');
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = () => void mistakes.upsert({ ...m.data, screenshotDataUrl: String(reader.result ?? '') }, m.id);
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                      {m.data.screenshotDataUrl && (
                        <Button size="sm" variant="ghost" onClick={() => void mistakes.upsert({ ...m.data, screenshotDataUrl: undefined }, m.id)}>
                          Remove image
                        </Button>
                      )}
                      {drawingsCol.items.length > 0 && (
                        <Select
                          aria-label="Attach saved ink sketch"
                          value={m.data.linkedDrawingId ?? ''}
                          onChange={(e) => void mistakes.upsert({ ...m.data, linkedDrawingId: e.target.value || undefined }, m.id)}
                        >
                          <option value="">Attach ink sketch…</option>
                          {drawingsCol.items.map((d) => <option key={d.id} value={d.id}>{d.data.title}</option>)}
                        </Select>
                      )}
                    </div>
                    {m.data.linkedDrawingId && (() => {
                      const dr = drawingsCol.items.find((x) => x.id === m.data.linkedDrawingId);
                      return dr ? (
                        <svg viewBox="0 0 800 360" aria-label={`Attached sketch: ${dr.data.title}`} style={{ marginTop: 6, width: '100%', maxWidth: 280, height: 110, background: 'var(--sx-bg-canvas)', borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)' }}>
                          {dr.data.paths.map((p, i) => <path key={i} d={p} fill="var(--sx-text-primary)" />)}
                        </svg>
                      ) : null;
                    })()}
                    {m.data.screenshotDataUrl && (
                      <img src={m.data.screenshotDataUrl} alt="Mistake screenshot attachment" style={{ marginTop: 6, maxWidth: 280, maxHeight: 160, borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)' }} />
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Select aria-label="Error category" value={m.data.category} onChange={(e) => void mistakes.upsert({ ...m.data, category: e.target.value as MistakeCategory }, m.id)}>
                      {MISTAKE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </Select>
                    <Button size="sm" onClick={() => void mistakes.upsert({ ...m.data, resolved: !m.data.resolved }, m.id)}>
                      {m.data.resolved ? 'Reopen' : 'Resolve'}
                    </Button>
                    <Button size="sm" variant="ghost" aria-label="Delete mistake" onClick={() => void mistakes.remove(m.id)}>
                      <Trash2 size={14} strokeWidth={1.75} />
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'import' && (
        <Card padding={20}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontWeight: 600 }}>Bulk Question Import (JSON / CSV RFC-4180 / Markdown)</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input ref={fileInputRef} type="file" accept=".json,.csv,.md,.markdown" style={{ display: 'none' }} onChange={(e) => handleFileImport(e.target.files?.[0])} />
              <Button size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload size={14} strokeWidth={1.75} /> Choose File
              </Button>
              <Select aria-label="Import format" value={importFormat} onChange={(e) => setImportFormat(e.target.value as 'json' | 'csv' | 'markdown')}>
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
                <option value="markdown">Markdown blocks (---)</option>
              </Select>
            </div>
          </div>
          <textarea
            aria-label="Bulk import payload"
            rows={8}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='[{"type":"single-mcq","subject":"Physics","stem":"SI unit of force?","options":["A: N","B: J"],"correctAnswer":"A","source":"Personal Notes","license":"CC0"}]'
            className="sx-input sx-mono"
            style={{ padding: 12, fontSize: '0.8rem', minHeight: 160, resize: 'vertical', width: '100%' }}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button disabled={importParsing} onClick={() => void runBulkValidation()}>
              <Upload size={14} strokeWidth={1.75} /> {importParsing ? 'Validating…' : 'Validate & Preview'}
            </Button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
              <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
              Skip duplicate stems
            </label>
            {importPreview && (
              <>
                <Button size="sm" variant="ghost" onClick={() => setImportPreview(null)}>
                  <X size={14} strokeWidth={1.75} /> Cancel
                </Button>
                {importPreview.valid.length > 0 && (
                  <Button variant="primary" onClick={() => void commitImport()}>
                    <Check size={14} strokeWidth={1.75} /> Commit Valid Rows ({importPreview.valid.length})
                  </Button>
                )}
              </>
            )}
          </div>
          {importPreview && (
            <div style={{ marginTop: 12 }}>
              <div className="sx-mono" style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)', marginBottom: 8 }}>
                Valid: {importPreview.valid.length} · Errors: {importPreview.errors.length} · Duplicates (incl. existing bank): {importPreview.duplicates}
                {importEngineLabel ? ` · Parsed via ${importEngineLabel === 'worker' ? 'Web Worker (off-main-thread)' : 'main-thread fallback'}` : ''}
              </div>
              {importPreview.errors.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <StateError title="Validation flagged invalid rows" detail={importPreview.errors.slice(0, 6).join(' | ')} />
                </div>
              )}
              {importPreview.valid.length > 0 && (
                <div style={{ overflowX: 'auto' }}>
                  <table className="sx-table">
                    <thead><tr><th>Type</th><th>Subject</th><th>Stem</th><th>Answer</th><th>Source</th></tr></thead>
                    <tbody>
                      {importPreview.valid.slice(0, 8).map((v) => (
                        <tr key={v.id}>
                          <td className="sx-mono">{v.type}</td>
                          <td>{v.subject}</td>
                          <td>{v.stem.slice(0, 60)}</td>
                          <td className="sx-mono">{v.correctAnswer}</td>
                          <td>{v.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
