import { z } from 'zod';

/* ============================================================================
 * 1. EXAM TEMPLATE ENGINE & VERIFIED STARTER/EXPANDED PACKS (REQ-010..017)
 *    Structure only — ZERO fabricated PYQs.
 * ============================================================================ */

export const markingSchemeSchema = z.object({
  correct: z.number(),
  incorrect: z.number(),
  unattempted: z.number().default(0),
  partial: z.boolean().default(false)
});

export const examTopicSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  weightageHint: z.string().optional()
});

export const examChapterSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  topics: z.array(examTopicSchema).default([])
});

export const examSubjectSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  chapters: z.array(examChapterSchema).default([])
});

export const examTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(200),
  category: z.enum(['school', 'engineering', 'medical', 'government', 'higher-ed', 'custom']),
  pattern: z.string().min(1),
  durationMinutes: z.number().int().positive(),
  totalMarks: z.number().positive(),
  marking: markingSchemeSchema,
  scheduleNotes: z.string().default(''),
  targetDate: z.string().default(''),
  targetScore: z.number().nonnegative().default(0),
  subjects: z.array(examSubjectSchema).min(1),
  meta: z.object({
    source: z.string().min(1),
    license: z.string().min(1),
    version: z.string().min(1),
    verified: z.boolean(),
    containsPyqs: z.literal(false).default(false)
  })
});

export type ExamTemplate = z.infer<typeof examTemplateSchema>;

export const STARTER_EXAM_PACKS: ExamTemplate[] = [
  {
    id: 'pack-jee-main',
    name: 'JEE Main',
    category: 'engineering',
    pattern: 'Paper 1 (B.E./B.Tech) · MCQ + Numerical · 3 sections',
    durationMinutes: 180,
    totalMarks: 300,
    marking: { correct: 4, incorrect: -1, unattempted: 0, partial: false },
    scheduleNotes: 'Verify current-year NTA bulletin before exam.',
    targetDate: '',
    targetScore: 220,
    subjects: [
      {
        id: 'phy',
        title: 'Physics',
        chapters: [
          { id: 'kinematics', title: 'Kinematics & Laws of Motion', topics: [{ id: 'proj', title: 'Projectile Motion' }, { id: 'nl', title: "Newton's Laws" }] },
          { id: 'rot', title: 'Rotational Motion', topics: [{ id: 'moi', title: 'Moment of Inertia' }, { id: 'ang', title: 'Angular Momentum' }] },
          { id: 'elec', title: 'Electrostatics & Current', topics: [{ id: 'gauss', title: 'Gauss Law' }, { id: 'rc', title: 'RC Circuits' }] },
          { id: 'optics', title: 'Optics & Modern Physics', topics: [{ id: 'lens', title: 'Thin Lenses' }, { id: 'photo', title: 'Photoelectric Effect' }] }
        ]
      },
      {
        id: 'chem',
        title: 'Chemistry',
        chapters: [
          { id: 'thermo', title: 'Thermodynamics & Equilibrium', topics: [{ id: 'gibbs', title: 'Gibbs Energy' }, { id: 'kp', title: 'Chemical Equilibrium' }] },
          { id: 'goc', title: 'Organic Fundamentals (GOC)', topics: [{ id: 'ind', title: 'Inductive & Resonance' }] },
          { id: 'coord', title: 'Coordination Compounds', topics: [{ id: 'cft', title: 'Crystal Field Theory' }] }
        ]
      },
      {
        id: 'math',
        title: 'Mathematics',
        chapters: [
          { id: 'calc', title: 'Calculus', topics: [{ id: 'lim', title: 'Limits & Continuity' }, { id: 'int', title: 'Definite Integration' }] },
          { id: 'alg', title: 'Matrices & Complex Numbers', topics: [{ id: 'det', title: 'Determinants' }] },
          { id: 'vec', title: 'Vectors & 3D Geometry', topics: [{ id: 'lines', title: 'Skew Lines' }] }
        ]
      }
    ],
    meta: { source: 'NTA public syllabus structure (verify annually)', license: 'CC0-1.0 structure', version: '1.0.0', verified: true, containsPyqs: false }
  },
  {
    id: 'pack-jee-advanced',
    name: 'JEE Advanced',
    category: 'engineering',
    pattern: 'Paper 1 + Paper 2 · MCQ, MSQ (partial marking), Numerical, Matching',
    durationMinutes: 360,
    totalMarks: 360,
    marking: { correct: 4, incorrect: -2, unattempted: 0, partial: true },
    scheduleNotes: 'Verify organizing IIT marking rules each year.',
    targetDate: '',
    targetScore: 180,
    subjects: [
      { id: 'phy', title: 'Physics', chapters: [{ id: 'mech', title: 'Rigid Body & Fluids', topics: [{ id: 'roll', title: 'Rolling Motion' }] }, { id: 'em', title: 'Electromagnetism', topics: [{ id: 'emi', title: 'EMI & Faraday Law' }] }] },
      { id: 'chem', title: 'Chemistry', chapters: [{ id: 'phys-chem', title: 'Physical Chemistry', topics: [{ id: 'kinetics', title: 'Chemical Kinetics' }] }, { id: 'org-mech', title: 'Reaction Mechanisms', topics: [{ id: 'sn', title: 'SN1 / SN2 / E1 / E2' }] }] },
      { id: 'math', title: 'Mathematics', chapters: [{ id: 'conics', title: 'Conic Sections', topics: [{ id: 'parabola', title: 'Parabola Tangents' }] }, { id: 'prob', title: 'Probability', topics: [{ id: 'bayes', title: 'Bayes Theorem' }] }] }
    ],
    meta: { source: 'Organizing IIT public syllabus structure (verify annually)', license: 'CC0-1.0 structure', version: '1.0.0', verified: true, containsPyqs: false }
  },
  {
    id: 'pack-neet-ug',
    name: 'NEET UG',
    category: 'medical',
    pattern: 'Single paper · Physics, Chemistry, Botany, Zoology · MCQ',
    durationMinutes: 200,
    totalMarks: 720,
    marking: { correct: 4, incorrect: -1, unattempted: 0, partial: false },
    scheduleNotes: 'Verify current NMC/NTA syllabus bulletin.',
    targetDate: '',
    targetScore: 620,
    subjects: [
      { id: 'bio', title: 'Biology', chapters: [{ id: 'cell', title: 'Cell & Biomolecules', topics: [{ id: 'mitosis', title: 'Cell Cycle' }] }, { id: 'genetics', title: 'Genetics & Evolution', topics: [{ id: 'mendel', title: 'Mendelian Ratios' }] }, { id: 'hum-phys', title: 'Human Physiology', topics: [{ id: 'cardiac', title: 'Cardiac Cycle' }] }] },
      { id: 'phy', title: 'Physics', chapters: [{ id: 'opt', title: 'Ray & Wave Optics', topics: [{ id: 'ydse', title: 'YDSE' }] }, { id: 'semi', title: 'Semiconductors', topics: [{ id: 'gates', title: 'Logic Gates' }] }] },
      { id: 'chem', title: 'Chemistry', chapters: [{ id: 'bio-mol', title: 'Solutions & Electrochemistry', topics: [{ id: 'nernst', title: 'Nernst Equation' }] }] }
    ],
    meta: { source: 'NMC / NTA public syllabus structure (verify annually)', license: 'CC0-1.0 structure', version: '1.0.0', verified: true, containsPyqs: false }
  },
  {
    id: 'pack-cbse-12',
    name: 'CBSE Class 12',
    category: 'school',
    pattern: 'Board Theory + Practical · Short/Long/Case-study/MCQ',
    durationMinutes: 180,
    totalMarks: 100,
    marking: { correct: 1, incorrect: 0, unattempted: 0, partial: true },
    scheduleNotes: 'Verify rationalised NCERT chapters for your session.',
    targetDate: '',
    targetScore: 92,
    subjects: [
      { id: 'phy', title: 'Physics', chapters: [{ id: 'ec', title: 'Electric Charges & Fields', topics: [{ id: 'coulomb', title: 'Coulomb Law' }] }] },
      { id: 'chem', title: 'Chemistry', chapters: [{ id: 'dblock', title: 'd & f Block Elements', topics: [{ id: 'lanth', title: 'Lanthanoid Contraction' }] }] },
      { id: 'math', title: 'Mathematics', chapters: [{ id: 'aod', title: 'Applications of Derivatives', topics: [{ id: 'max', title: 'Maxima & Minima' }] }] }
    ],
    meta: { source: 'CBSE / NCERT public structure (verify annually)', license: 'CC0-1.0 structure', version: '1.0.0', verified: true, containsPyqs: false }
  }
];

/* Expanded packs moved to lazy subpath `@synadex/core/packs` to preserve core shell budget. */

/* ============================================================================
 * 2. QUESTION BANK, 14 TYPES, CBT SCORING & 18 POST-TEST METRICS (REQ-080..091)
 * ============================================================================ */

export const QUESTION_TYPES = [
  'single-mcq', 'multi-msq', 'numerical', 'integer', 'true-false',
  'assertion-reason', 'match-matrix', 'fill-blank', 'short-subjective',
  'long-subjective', 'case-study', 'comprehension', 'diagram-based', 'statement-eval'
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const MISTAKE_CATEGORIES = [
  'concept-gap', 'formula-forgot', 'silly-arithmetic', 'misread-question',
  'time-pressure', 'sign-error', 'unit-error', 'guessing-penalty',
  'incomplete-msq', 'other'
] as const;
export type MistakeCategory = (typeof MISTAKE_CATEGORIES)[number];

export const PRACTICE_MODES = [
  'topic',
  'chapter',
  'subject',
  'pyq',
  'random',
  'weak-topic',
  'mistake-based',
  'timed',
  'custom',
  'adaptive',
  'daily-challenge',
  'mixed-revision'
] as const;
export type PracticeMode = (typeof PRACTICE_MODES)[number];

export const MARKING_PRESETS = [
  { id: 'jee-main', label: 'JEE Main (+4 / -1)', positive: 4, negative: -1, partial: false },
  { id: 'jee-adv', label: 'JEE Advanced (+4 / -2 Partial)', positive: 4, negative: -2, partial: true },
  { id: 'neet', label: 'NEET UG (+4 / -1)', positive: 4, negative: -1, partial: false },
  { id: 'gate', label: 'GATE (+2 / -0.66)', positive: 2, negative: -0.66, partial: false },
  { id: 'no-neg', label: 'No Negative (+1 / 0)', positive: 1, negative: 0, partial: false }
] as const;

export const questionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(QUESTION_TYPES),
  examId: z.string().default('custom'),
  subject: z.string().min(1),
  chapter: z.string().default('General'),
  topic: z.string().default('General'),
  subtopic: z.string().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  stem: z.string().min(1),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string().min(1),
  tolerance: z.number().nonnegative().default(0.01),
  solution: z.string().default(''),
  explanation: z.string().optional(),
  userNotes: z.string().optional(),
  tags: z.array(z.string()).default([]),
  marksPositive: z.number().default(4),
  marksNegative: z.number().default(-1),
  markingPartial: z.boolean().optional(),
  expectedSeconds: z.number().int().positive().default(120),
  source: z.string().min(1),
  license: z.string().min(1),
  isPyq: z.boolean().default(false),
  pyqYear: z.number().int().optional(),
  session: z.string().optional(),
  shift: z.string().optional(),
  diagramNote: z.string().optional(),
  createdAt: z.string()
});
export type QuestionRecord = z.infer<typeof questionSchema>;

/** Extracts option key cleanly from "A: ...", "A) ...", "A. ...", or bare text. */
export function extractOptionKey(option: string, fallbackIndex: number): string {
  const m = option.trim().match(/^([A-Za-z0-9]+)\s*[:.)]\s*/);
  if (m?.[1]) return m[1].toUpperCase();
  return option.trim() || String.fromCharCode(65 + fallbackIndex);
}

function normalizePairSet(raw: string): string {
  return raw
    .split(',')
    .map((p) => p.trim().toUpperCase().replace(/\s*[-:=→>]+\s*/g, '-'))
    .filter(Boolean)
    .sort()
    .join(',');
}

export function gradeQuestion(
  q: QuestionRecord,
  userAnswer: string,
  override?: { marksPositive?: number; marksNegative?: number; markingPartial?: boolean }
): { status: 'correct' | 'partial' | 'incorrect' | 'unattempted'; marks: number } {
  const ans = userAnswer.trim();
  if (!ans) return { status: 'unattempted', marks: 0 };

  const pos = override?.marksPositive ?? q.marksPositive;
  const neg = override?.marksNegative ?? q.marksNegative;
  const allowPartial = override?.markingPartial ?? q.markingPartial ?? true;

  if (q.type === 'numerical' || q.type === 'integer') {
    const u = Number(ans);
    const c = Number(q.correctAnswer);
    if (Number.isFinite(u) && Number.isFinite(c) && Math.abs(u - c) <= q.tolerance) {
      return { status: 'correct', marks: pos };
    }
    return { status: 'incorrect', marks: neg };
  }

  if (q.type === 'multi-msq') {
    const expected = new Set(q.correctAnswer.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean));
    const chosen = new Set(ans.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean));
    if (chosen.size === 0) return { status: 'unattempted', marks: 0 };
    for (const c of chosen) {
      if (!expected.has(c)) return { status: 'incorrect', marks: neg };
    }
    if (chosen.size === expected.size) return { status: 'correct', marks: pos };
    if (!allowPartial) return { status: 'incorrect', marks: neg };
    // JEE Advanced partial marking rule: +1 per correct subset option when zero wrong options selected
    return { status: 'partial', marks: Math.max(0, Math.min(pos, chosen.size)) };
  }

  if (q.type === 'match-matrix') {
    return normalizePairSet(ans) === normalizePairSet(q.correctAnswer)
      ? { status: 'correct', marks: pos }
      : { status: 'incorrect', marks: neg };
  }

  if (q.type === 'true-false') {
    const norm = (s: string) => {
      const l = s.trim().toLowerCase();
      if (l === 't' || l === 'true' || l === 'yes') return 'true';
      if (l === 'f' || l === 'false' || l === 'no') return 'false';
      return l;
    };
    return norm(ans) === norm(q.correctAnswer)
      ? { status: 'correct', marks: pos }
      : { status: 'incorrect', marks: neg };
  }

  if (q.type === 'short-subjective' || q.type === 'long-subjective') {
    if (ans.toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
      return { status: 'correct', marks: pos };
    }
    // Subjective responses require human self-check — never penalize with negative marks automatically.
    return { status: 'partial', marks: 0 };
  }

  const exact = ans.toLowerCase() === q.correctAnswer.trim().toLowerCase();
  return exact ? { status: 'correct', marks: pos } : { status: 'incorrect', marks: neg };
}

export interface PracticeSelectInput {
  questions: QuestionRecord[];
  mode: PracticeMode;
  subject?: string;
  chapter?: string;
  topic?: string;
  unresolvedMistakeIds?: string[];
  weakTopics?: string[];
  customIds?: string[];
  limit?: number;
  seedKey?: string;
}

/** Deterministic seeded shuffle for daily challenge & reproducible practice sets. */
function seededOrder<T>(items: T[], seedStr: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h ^= i + 0x9e3779b9;
    h = Math.imul(h, 2246822507);
    const j = (h >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Implements all 12 Phase 3 practice modes over real stored questions. */
export function selectPracticeSet(input: PracticeSelectInput): QuestionRecord[] {
  const { questions, mode, subject, chapter, topic, limit } = input;
  const unresolvedSet = new Set(input.unresolvedMistakeIds ?? []);
  const weakSet = new Set((input.weakTopics ?? []).map((t) => t.toLowerCase()));
  const customSet = new Set(input.customIds ?? []);
  let pool: QuestionRecord[];

  switch (mode) {
    case 'subject':
      pool = subject && subject !== 'all' ? questions.filter((q) => q.subject === subject) : [...questions];
      break;
    case 'chapter':
      pool = chapter && chapter !== 'all' ? questions.filter((q) => q.chapter === chapter) : [...questions];
      break;
    case 'topic':
      pool = topic && topic !== 'all' ? questions.filter((q) => q.topic === topic) : [...questions];
      break;
    case 'pyq':
      pool = questions.filter((q) => q.isPyq);
      break;
    case 'mistake-based':
      pool = questions.filter((q) => unresolvedSet.has(q.id));
      break;
    case 'weak-topic':
      pool = questions.filter((q) => weakSet.has(q.topic.toLowerCase()) || weakSet.has(q.chapter.toLowerCase()));
      break;
    case 'custom':
      pool = customSet.size > 0 ? questions.filter((q) => customSet.has(q.id)) : [...questions];
      break;
    case 'adaptive': {
      const rank = { easy: 0, medium: 1, hard: 2 };
      pool = [...questions].sort((a, b) => {
        const aMistake = unresolvedSet.has(a.id) ? 0 : 1;
        const bMistake = unresolvedSet.has(b.id) ? 0 : 1;
        return aMistake - bMistake || rank[a.difficulty] - rank[b.difficulty];
      });
      break;
    }
    case 'daily-challenge': {
      const today = input.seedKey ?? new Date().toISOString().slice(0, 10);
      pool = seededOrder(questions, `daily-${today}`);
      break;
    }
    case 'mixed-revision': {
      const bySub = new Map<string, QuestionRecord[]>();
      for (const q of questions) bySub.set(q.subject, [...(bySub.get(q.subject) ?? []), q]);
      pool = [];
      let round = 0;
      let added = true;
      while (added) {
        added = false;
        for (const list of bySub.values()) {
          if (list[round]) {
            pool.push(list[round]!);
            added = true;
          }
        }
        round++;
      }
      break;
    }
    case 'random':
      pool = seededOrder(questions, input.seedKey ?? String(Date.now()));
      break;
    case 'timed':
    default:
      pool = [...questions];
      break;
  }

  return typeof limit === 'number' && limit > 0 ? pool.slice(0, limit) : pool;
}

export interface AttemptItem {
  questionId: string;
  subject: string;
  chapter: string;
  topic?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  answer: string;
  markedForReview: boolean;
  timeSpentSeconds: number;
  expectedSeconds?: number;
  status: 'correct' | 'partial' | 'incorrect' | 'unattempted';
  marks: number;
  maxMarks: number;
}

export interface BreakdownRow {
  key: string;
  score: number;
  maxScore: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracyPct: number;
}

export interface PostTestMetrics {
  totalQuestions: number;
  attempted: number;
  unattempted: number;
  correct: number;
  partial: number;
  incorrect: number;
  score: number;
  maxScore: number;
  percentage: number;
  accuracyPct: number;
  attemptRatePct: number;
  negativeMarksLost: number;
  positiveMarksEarned: number;
  totalTimeSeconds: number;
  timeLostSeconds: number;
  avgTimePerQuestion: number;
  avgTimeCorrect: number;
  avgTimeIncorrect: number;
  carelessMistakes: number;
  conceptualMistakes: number;
  guessingCount: number;
  deltaScore: number | null;
  deltaPct: number | null;
  subjectBreakdown: Array<{ subject: string; score: number; maxScore: number; correct: number; incorrect: number; unattempted: number; accuracyPct: number }>;
  chapterBreakdown: BreakdownRow[];
  topicBreakdown: BreakdownRow[];
  difficultyBreakdown: BreakdownRow[];
}

function buildBreakdown(items: AttemptItem[], getKey: (i: AttemptItem) => string): BreakdownRow[] {
  const map = new Map<string, AttemptItem[]>();
  for (const it of items) {
    const k = getKey(it) || 'General';
    map.set(k, [...(map.get(k) ?? []), it]);
  }
  return Array.from(map.entries()).map(([key, list]) => {
    const c = list.filter((i) => i.status === 'correct').length;
    const w = list.filter((i) => i.status === 'incorrect').length;
    const u = list.filter((i) => i.status === 'unattempted').length;
    const att = list.length - u;
    return {
      key,
      score: Number(list.reduce((s, i) => s + i.marks, 0).toFixed(2)),
      maxScore: Number(list.reduce((s, i) => s + i.maxMarks, 0).toFixed(2)),
      correct: c,
      incorrect: w,
      unattempted: u,
      accuracyPct: att > 0 ? Math.round((c / att) * 100) : 0
    };
  });
}

/** Computes all 18 real-data post-test metrics — ZERO invented percentile or rank predictions. */
export function computePostTestMetrics(
  items: AttemptItem[],
  previous?: Pick<PostTestMetrics, 'score' | 'percentage'> | null
): PostTestMetrics {
  const totalQuestions = items.length;
  const correct = items.filter((i) => i.status === 'correct').length;
  const partial = items.filter((i) => i.status === 'partial').length;
  const incorrect = items.filter((i) => i.status === 'incorrect').length;
  const unattempted = items.filter((i) => i.status === 'unattempted').length;
  const attempted = totalQuestions - unattempted;
  const score = Number(items.reduce((s, i) => s + i.marks, 0).toFixed(2));
  const maxScore = Number(items.reduce((s, i) => s + i.maxMarks, 0).toFixed(2));
  const percentage = maxScore > 0 ? Number(((score / maxScore) * 100).toFixed(1)) : 0;
  const positiveMarksEarned = Number(items.filter((i) => i.marks > 0).reduce((s, i) => s + i.marks, 0).toFixed(2));
  const negativeMarksLost = Number(items.filter((i) => i.marks < 0).reduce((s, i) => s + Math.abs(i.marks), 0).toFixed(2));
  const totalTimeSeconds = items.reduce((s, i) => s + i.timeSpentSeconds, 0);
  const cTime = items.filter((i) => i.status === 'correct').reduce((s, i) => s + i.timeSpentSeconds, 0);
  const wTime = items.filter((i) => i.status === 'incorrect').reduce((s, i) => s + i.timeSpentSeconds, 0);

  // Time lost = time spent on wrong answers + overtime above expected on unattempted items.
  const timeLostSeconds = items.reduce((sum, i) => {
    if (i.status === 'incorrect') return sum + i.timeSpentSeconds;
    const exp = i.expectedSeconds ?? 120;
    if (i.status === 'unattempted' && i.timeSpentSeconds > exp * 0.25) return sum + i.timeSpentSeconds;
    return sum;
  }, 0);

  const wrongItems = items.filter((i) => i.status === 'incorrect');
  const carelessMistakes = wrongItems.filter((i) => i.difficulty === 'easy' || (i.timeSpentSeconds > 0 && i.timeSpentSeconds < 20)).length;
  const conceptualMistakes = wrongItems.filter((i) => i.difficulty !== 'easy' && i.timeSpentSeconds >= 20).length;
  const guessingCount = wrongItems.filter((i) => (i.timeSpentSeconds > 0 && i.timeSpentSeconds < 15) || i.markedForReview).length;

  const subjectBreakdown = buildBreakdown(items, (i) => i.subject).map((r) => ({
    subject: r.key,
    score: r.score,
    maxScore: r.maxScore,
    correct: r.correct,
    incorrect: r.incorrect,
    unattempted: r.unattempted,
    accuracyPct: r.accuracyPct
  }));

  return {
    totalQuestions,
    attempted,
    unattempted,
    correct,
    partial,
    incorrect,
    score,
    maxScore,
    percentage,
    accuracyPct: attempted > 0 ? Number(((correct / attempted) * 100).toFixed(1)) : 0,
    attemptRatePct: totalQuestions > 0 ? Number(((attempted / totalQuestions) * 100).toFixed(1)) : 0,
    negativeMarksLost,
    positiveMarksEarned,
    totalTimeSeconds,
    timeLostSeconds,
    avgTimePerQuestion: totalQuestions > 0 ? Number((totalTimeSeconds / totalQuestions).toFixed(1)) : 0,
    avgTimeCorrect: correct > 0 ? Number((cTime / correct).toFixed(1)) : 0,
    avgTimeIncorrect: incorrect > 0 ? Number((wTime / incorrect).toFixed(1)) : 0,
    carelessMistakes,
    conceptualMistakes,
    guessingCount,
    deltaScore: previous ? Number((score - previous.score).toFixed(2)) : null,
    deltaPct: previous ? Number((percentage - previous.percentage).toFixed(1)) : null,
    subjectBreakdown,
    chapterBreakdown: buildBreakdown(items, (i) => `${i.subject} · ${i.chapter}`),
    topicBreakdown: buildBreakdown(items, (i) => i.topic ?? i.chapter),
    difficultyBreakdown: buildBreakdown(items, (i) => i.difficulty)
  };
}

/** RFC-4180 quote-aware CSV line parser (handles commas inside quoted fields). */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

export function parseQuestionsBulk(
  raw: string,
  format: 'json' | 'csv' | 'markdown',
  existingStems: string[] = []
): { valid: QuestionRecord[]; errors: string[]; duplicates: number; duplicateStems: string[] } {
  const valid: QuestionRecord[] = [];
  const errors: string[] = [];
  const seen = new Set(existingStems.map((s) => s.trim().toLowerCase()));
  const duplicateStems: string[] = [];
  let duplicates = 0;

  const pushCandidate = (obj: unknown, label: string) => {
    const res = questionSchema.safeParse({
      id: (obj as { id?: string })?.id || `q-${crypto.randomUUID()}`,
      createdAt: (obj as { createdAt?: string })?.createdAt || new Date().toISOString(),
      ...(typeof obj === 'object' && obj !== null ? obj : {})
    });
    if (!res.success) {
      errors.push(`${label}: ${res.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join(', ')}`);
      return;
    }
    const key = res.data.stem.trim().toLowerCase();
    if (seen.has(key)) {
      duplicates++;
      duplicateStems.push(res.data.stem.slice(0, 64));
    }
    seen.add(key);
    valid.push(res.data);
  };

  if (format === 'json') {
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      list.forEach((item, idx) => pushCandidate(item, `Row ${idx + 1}`));
    } catch (err) {
      errors.push(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  } else if (format === 'csv') {
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      return { valid, errors: ['CSV requires a header row and at least one data row.'], duplicates, duplicateStems };
    }
    const headers = parseCsvLine(lines[0]!);
    lines.slice(1).forEach((line, idx) => {
      const vals = parseCsvLine(line);
      const obj: Record<string, unknown> = {};
      headers.forEach((h, ci) => {
        const v = vals[ci] ?? '';
        if (h === 'options' || h === 'tags') obj[h] = v ? v.split('|').map((s) => s.trim()).filter(Boolean) : [];
        else if (['marksPositive', 'marksNegative', 'tolerance', 'expectedSeconds', 'pyqYear'].includes(h)) obj[h] = v ? Number(v) : undefined;
        else if (h === 'isPyq' || h === 'markingPartial') obj[h] = v.toLowerCase() === 'true';
        else obj[h] = v;
      });
      pushCandidate(obj, `CSV line ${idx + 2}`);
    });
  } else {
    const blocks = raw.split(/\r?\n[ \t]*---[ \t]*\r?\n/).map((b) => b.trim()).filter(Boolean);
    blocks.forEach((block, idx) => {
      const getField = (k: string) => {
        const m = block.match(new RegExp(`^${k}:\\s*(.+)$`, 'im'));
        return m ? m[1]!.trim() : '';
      };
      pushCandidate(
        {
          type: getField('type') || 'single-mcq',
          subject: getField('subject') || 'General',
          chapter: getField('chapter') || 'General',
          topic: getField('topic') || 'General',
          difficulty: (getField('difficulty') || 'medium').toLowerCase(),
          stem: getField('stem') || block.split(/\r?\n/)[0] || '',
          options: getField('options') ? getField('options').split('|').map((s) => s.trim()).filter(Boolean) : [],
          correctAnswer: getField('answer'),
          solution: getField('solution'),
          source: getField('source') || 'User Markdown Import',
          license: getField('license') || 'Personal Notes',
          isPyq: getField('isPyq').toLowerCase() === 'true'
        },
        `MD block ${idx + 1}`
      );
    });
  }

  return { valid, errors, duplicates, duplicateStems };
}

/* ============================================================================
 * 3. DIMENSIONAL ANALYSIS & EXACT UNIT CONVERSIONS (REQ-250)
 * ============================================================================ */

export type DimVec = [number, number, number, number, number]; // [M, L, T, I, Θ]

export const DIMENSION_UNITS: Record<string, { label: string; dim: DimVec; toSI: number; group: string }> = {
  m: { label: 'meter (m)', dim: [0, 1, 0, 0, 0], toSI: 1, group: 'length' },
  cm: { label: 'centimeter (cm)', dim: [0, 1, 0, 0, 0], toSI: 0.01, group: 'length' },
  km: { label: 'kilometer (km)', dim: [0, 1, 0, 0, 0], toSI: 1000, group: 'length' },
  kg: { label: 'kilogram (kg)', dim: [1, 0, 0, 0, 0], toSI: 1, group: 'mass' },
  g: { label: 'gram (g)', dim: [1, 0, 0, 0, 0], toSI: 0.001, group: 'mass' },
  s: { label: 'second (s)', dim: [0, 0, 1, 0, 0], toSI: 1, group: 'time' },
  min: { label: 'minute (min)', dim: [0, 0, 1, 0, 0], toSI: 60, group: 'time' },
  hr: { label: 'hour (hr)', dim: [0, 0, 1, 0, 0], toSI: 3600, group: 'time' },
  'm/s': { label: 'm/s', dim: [0, 1, -1, 0, 0], toSI: 1, group: 'speed' },
  'km/h': { label: 'km/h', dim: [0, 1, -1, 0, 0], toSI: 1 / 3.6, group: 'speed' },
  N: { label: 'newton (N)', dim: [1, 1, -2, 0, 0], toSI: 1, group: 'force' },
  dyn: { label: 'dyne (dyn)', dim: [1, 1, -2, 0, 0], toSI: 1e-5, group: 'force' },
  J: { label: 'joule (J)', dim: [1, 2, -2, 0, 0], toSI: 1, group: 'energy' },
  erg: { label: 'erg', dim: [1, 2, -2, 0, 0], toSI: 1e-7, group: 'energy' },
  eV: { label: 'electron-volt (eV)', dim: [1, 2, -2, 0, 0], toSI: 1.602176634e-19, group: 'energy' },
  cal: { label: 'calorie (cal)', dim: [1, 2, -2, 0, 0], toSI: 4.184, group: 'energy' },
  Pa: { label: 'pascal (Pa)', dim: [1, -1, -2, 0, 0], toSI: 1, group: 'pressure' },
  atm: { label: 'atmosphere (atm)', dim: [1, -1, -2, 0, 0], toSI: 101325, group: 'pressure' },
  bar: { label: 'bar', dim: [1, -1, -2, 0, 0], toSI: 100000, group: 'pressure' },
  K: { label: 'kelvin (K)', dim: [0, 0, 0, 0, 1], toSI: 1, group: 'temperature' },
  A: { label: 'ampere (A)', dim: [0, 0, 0, 1, 0], toSI: 1, group: 'current' }
};

export function checkDimensionalEquality(lhsUnit: string, rhsUnit: string): { equal: boolean; lhs: DimVec; rhs: DimVec; message: string } {
  const l = DIMENSION_UNITS[lhsUnit];
  const r = DIMENSION_UNITS[rhsUnit];
  if (!l || !r) {
    return { equal: false, lhs: [0, 0, 0, 0, 0], rhs: [0, 0, 0, 0, 0], message: 'Unknown unit symbol.' };
  }
  const equal = l.dim.every((v, i) => v === r.dim[i]);
  const fmt = (d: DimVec) => `[M^${d[0]} L^${d[1]} T^${d[2]} I^${d[3]} Θ^${d[4]}]`;
  return {
    equal,
    lhs: l.dim,
    rhs: r.dim,
    message: equal ? `Consistent: ${fmt(l.dim)}` : `Mismatch: ${lhsUnit} is ${fmt(l.dim)}, ${rhsUnit} is ${fmt(r.dim)}`
  };
}

export function convertUnitValue(value: number, fromUnit: string, toUnit: string): number {
  const f = DIMENSION_UNITS[fromUnit];
  const t = DIMENSION_UNITS[toUnit];
  if (!f || !t) throw new Error('Unknown unit.');
  if (!f.dim.every((v, i) => v === t.dim[i])) throw new Error(`Incompatible dimensions: ${fromUnit} → ${toUnit}`);
  return Number(((value * f.toSI) / t.toSI).toPrecision(9));
}

/* ============================================================================
 * 4. APPROVAL-BASED PLANNER RESCHEDULER (REQ-062)
 * ============================================================================ */

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  dueDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  recurring: 'none' | 'daily' | 'weekly';
}

export interface RescheduleProposalItem {
  taskId: string;
  title: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

export function proposeReschedule(
  tasks: StudyTask[],
  todayIso: string,
  dailyCapMinutes: number,
  holidays: string[]
): RescheduleProposalItem[] {
  const holidaySet = new Set(holidays);
  const used = new Map<string, number>();
  const addDays = (iso: string, d: number) => {
    const dt = new Date(`${iso}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + d);
    return dt.toISOString().slice(0, 10);
  };
  const proposals: RescheduleProposalItem[] = [];
  const pending = tasks
    .filter((t) => !t.completed)
    .sort((a, b) => {
      const pScore = (p: string) => (p === 'high' ? 0 : p === 'medium' ? 1 : 2);
      return pScore(a.priority) - pScore(b.priority) || a.dueDate.localeCompare(b.dueDate);
    });

  for (const t of pending) {
    let day = t.dueDate < todayIso ? todayIso : t.dueDate;
    let movedReason = t.dueDate < todayIso ? 'Overdue backlog' : '';
    let guard = 0;
    while (guard < 60 && (holidaySet.has(day) || (used.get(day) ?? 0) + t.estimatedMinutes > dailyCapMinutes)) {
      if (holidaySet.has(day) && !movedReason) movedReason = 'Falls on holiday block';
      else if (!movedReason) movedReason = `Exceeds ${dailyCapMinutes} min daily cap`;
      day = addDays(day, 1);
      guard++;
    }
    used.set(day, (used.get(day) ?? 0) + t.estimatedMinutes);
    if (day !== t.dueDate) {
      proposals.push({ taskId: t.id, title: t.title, fromDate: t.dueDate, toDate: day, reason: movedReason });
    }
  }
  return proposals;
}

/* ============================================================================
 * 5. ICS CALENDAR, FILTER-LIST PARSER, PACK VALIDATOR & PBKDF2 PIN (REQ-063/074/076/220)
 * ============================================================================ */

export function exportTasksToIcs(tasks: StudyTask[]): string {
  const esc = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Synadex//Study Planner//EN'];
  for (const t of tasks) {
    const dt = t.dueDate.replaceAll('-', '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${t.id}@synadex.local`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:${esc(t.title)}`,
      `DESCRIPTION:${esc(`${t.subject} · ${t.estimatedMinutes} min · priority: ${t.priority}`)}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function importTasksFromIcs(icsText: string): Array<Omit<StudyTask, 'id'>> {
  const out: Array<Omit<StudyTask, 'id'>> = [];
  const blocks = icsText.split(/BEGIN:VEVENT/i).slice(1);
  for (const b of blocks) {
    const endIdx = b.search(/END:VEVENT/i);
    const body = endIdx >= 0 ? b.slice(0, endIdx) : b;
    const summary = body.match(/SUMMARY:(.+)/i)?.[1]?.trim() ?? '';
    const dtRaw = body.match(/DTSTART[^:]*:(\d{8})/i)?.[1] ?? '';
    if (!summary || dtRaw.length !== 8) continue;
    const dueDate = `${dtRaw.slice(0, 4)}-${dtRaw.slice(4, 6)}-${dtRaw.slice(6, 8)}`;
    out.push({
      title: summary.replace(/\\,/g, ',').replace(/\\;/g, ';'),
      subject: 'Imported',
      dueDate,
      estimatedMinutes: 45,
      priority: 'medium',
      completed: false,
      recurring: 'none'
    });
  }
  return out;
}

export function parseFilterListRules(text: string): { domains: string[]; skipped: number } {
  const domains = new Set<string>();
  let skipped = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('!') || line.startsWith('#') || line.startsWith('[')) continue;
    const abp = line.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^?/i);
    const hosts = line.match(/^(?:0\.0\.0\.0|127\.0\.0\.1)\s+([a-z0-9.-]+\.[a-z]{2,})$/i);
    const domain = abp?.[1] ?? hosts?.[1];
    if (domain) domains.add(domain.toLowerCase());
    else skipped++;
  }
  return { domains: Array.from(domains).sort(), skipped };
}

export async function hashPinPbkdf2(pin: string, saltHex?: string): Promise<{ hashHex: string; saltHex: string }> {
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{2}/g)!.map((b) => parseInt(b, 16)))
    : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' }, key, 256);
  const toHex = (arr: Uint8Array) => Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return { hashHex: toHex(new Uint8Array(bits)), saltHex: toHex(saltBytes) };
}

/* ============================================================================
 * 6. GENERIC EXTERNAL NOTES BRIDGE (REQ-160 — ZERO INVENTED SNOTEE APIS)
 * ============================================================================ */

export interface ExternalNoteItem {
  id: string;
  title: string;
  updatedAt: string;
  providerId: string;
}

export interface ExternalNotesBridge {
  readonly providerId: string;
  readonly displayName: string;
  readonly isAvailable: boolean;
  readonly statusMessage: string;
  listNotes(): Promise<ExternalNoteItem[]>;
}

export const UNVERIFIED_SNOTEE_BRIDGE: ExternalNotesBridge = {
  providerId: 'snotee-optional',
  displayName: 'Snotee (Optional External Adapter)',
  isAvailable: false,
  statusMessage:
    'Blocked (Repo Verification): https://github.com/shinuXcode/Snote could not be verified publicly. No proprietary Snotee APIs are invented; Synadex built-in Markdown + freehand notes always work offline.',
  async listNotes() {
    return [];
  }
};

/* ============================================================================
 * 7. SAFE ALGORITHM DRY-RUN TRACER (REQ-257 — ZERO eval())
 * ============================================================================ */

export interface AlgoTraceStep {
  step: number;
  label: string;
  array: number[];
  highlight: number[];
  note: string;
}

export function traceBinarySearch(sortedArr: number[], target: number): AlgoTraceStep[] {
  const steps: AlgoTraceStep[] = [];
  let lo = 0;
  let hi = sortedArr.length - 1;
  let step = 1;
  while (lo <= hi && step <= 32) {
    const mid = Math.floor((lo + hi) / 2);
    const val = sortedArr[mid]!;
    if (val === target) {
      steps.push({ step, label: `Found at index ${mid}`, array: [...sortedArr], highlight: [mid], note: `arr[${mid}] = ${val} == ${target}` });
      return steps;
    }
    if (val < target) {
      steps.push({ step, label: `Go right (lo=${mid + 1})`, array: [...sortedArr], highlight: [lo, mid, hi], note: `arr[${mid}] = ${val} < ${target}` });
      lo = mid + 1;
    } else {
      steps.push({ step, label: `Go left (hi=${mid - 1})`, array: [...sortedArr], highlight: [lo, mid, hi], note: `arr[${mid}] = ${val} > ${target}` });
      hi = mid - 1;
    }
    step++;
  }
  steps.push({ step, label: 'Not found', array: [...sortedArr], highlight: [], note: `Search exhausted for ${target}` });
  return steps;
}

export function traceBubbleSort(input: number[]): AlgoTraceStep[] {
  const arr = [...input];
  const steps: AlgoTraceStep[] = [];
  let step = 1;
  for (let i = 0; i < arr.length; i++) {
    for (let j = 0; j < arr.length - i - 1; j++) {
      const swap = arr[j]! > arr[j + 1]!;
      if (swap) {
        const tmp = arr[j]!;
        arr[j] = arr[j + 1]!;
        arr[j + 1] = tmp;
      }
      steps.push({
        step: step++,
        label: swap ? `Swap (${j}, ${j + 1})` : `Keep (${j}, ${j + 1})`,
        array: [...arr],
        highlight: [j, j + 1],
        note: swap ? `Swapped so ${arr[j]} ≤ ${arr[j + 1]}` : `Already ordered`
      });
      if (step > 48) return steps;
    }
  }
  steps.push({ step, label: 'Sorted', array: [...arr], highlight: [], note: 'Array fully sorted ascending.' });
  return steps;
}
