import type { DatabaseAdapter } from '@synadex/database';
import type { QuestionRecord, QuestionType } from './domains';
import {
  EXTRACTED_QUESTIONS_COLLECTION,
  type ExtractedQuestionRecord,
  type ExtractedQuestionType
} from './intelligence';

/* ============================================================================
 * M4 — Intelligent Question Bank (@synadex/core/question-bank)
 * Lazy subpath export — 0 bytes added to the 200 KB core shell bundle.
 *
 * Bridges M3 extracted_questions into PracticeView's real `questions` bank:
 * - Automatic conversion with zero manual re-entry.
 * - Chapter -> Lecture -> Question hierarchy builder (source-aware IDs).
 * - Duplicate detection across lectures/documents (normalized stem fingerprint).
 * - Honest missing-answer handling (never fabricates answers).
 * - Accessible LaTeX equation input symbol palette.
 * ============================================================================ */

export const QUESTIONS_COLLECTION = 'questions';
export const MISSING_ANSWER_SENTINEL = '__AWAITING_VERIFICATION__';

export interface EquationSymbolItem {
  label: string;
  insert: string;
  group: 'structure' | 'calculus' | 'greek' | 'trig' | 'operators';
}

export const EQUATION_INPUT_SYMBOLS: ReadonlyArray<EquationSymbolItem> = [
  { label: 'a/b', insert: '\\frac{}{}', group: 'structure' },
  { label: 'xⁿ', insert: '^{}', group: 'structure' },
  { label: 'xₙ', insert: '_{}', group: 'structure' },
  { label: '√x', insert: '\\sqrt{}', group: 'structure' },
  { label: 'Matrix', insert: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', group: 'structure' },
  { label: '∫', insert: '\\int ', group: 'calculus' },
  { label: 'd/dx', insert: '\\frac{d}{dx}', group: 'calculus' },
  { label: '∂', insert: '\\partial ', group: 'calculus' },
  { label: '∑', insert: '\\sum ', group: 'calculus' },
  { label: 'lim', insert: '\\lim_{x \\to 0} ', group: 'calculus' },
  { label: 'α', insert: '\\alpha ', group: 'greek' },
  { label: 'β', insert: '\\beta ', group: 'greek' },
  { label: 'θ', insert: '\\theta ', group: 'greek' },
  { label: 'λ', insert: '\\lambda ', group: 'greek' },
  { label: 'μ', insert: '\\mu ', group: 'greek' },
  { label: 'π', insert: '\\pi ', group: 'greek' },
  { label: 'ω', insert: '\\omega ', group: 'greek' },
  { label: 'Δ', insert: '\\Delta ', group: 'greek' },
  { label: 'τ', insert: '\\tau ', group: 'greek' },
  { label: 'sin', insert: '\\sin()', group: 'trig' },
  { label: 'cos', insert: '\\cos()', group: 'trig' },
  { label: 'tan', insert: '\\tan()', group: 'trig' },
  { label: 'ln', insert: '\\ln()', group: 'trig' },
  { label: '±', insert: '\\pm ', group: 'operators' },
  { label: '≤', insert: '\\le ', group: 'operators' },
  { label: '≥', insert: '\\ge ', group: 'operators' },
  { label: '≠', insert: '\\ne ', group: 'operators' },
  { label: '∞', insert: '\\infty ', group: 'operators' },
  { label: '→', insert: '\\to ', group: 'operators' }
];

export function isMissingAnswer(q: Pick<QuestionRecord, 'correctAnswer' | 'tags'>): boolean {
  return (
    q.correctAnswer === MISSING_ANSWER_SENTINEL ||
    q.correctAnswer.trim() === '' ||
    (q.tags ?? []).includes('answer-unavailable')
  );
}

/** Normalizes stem text for duplicate detection across lectures and PDFs. */
export function normalizeStemFingerprint(stem: string): string {
  return stem
    .toLowerCase()
    .replace(/\$+/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapExtractedTypeToPracticeType(t: ExtractedQuestionType): QuestionType {
  switch (t) {
    case 'single-mcq':
    case 'multi-msq':
    case 'integer':
    case 'numerical':
    case 'true-false':
    case 'assertion-reason':
    case 'match-matrix':
    case 'fill-blank':
    case 'short-subjective':
    case 'long-subjective':
    case 'case-study':
    case 'diagram-based':
      return t;
    case 'decimal':
      return 'numerical';
    case 'paragraph':
      return 'comprehension';
    case 'unknown':
    default:
      return 'short-subjective';
  }
}

export interface AutoBankQuestionRecord extends QuestionRecord {
  documentId?: string;
  lectureLabel?: string;
  questionNumber?: string;
  sourcePages?: number[];
  answerStatus?: 'teacher-provided' | 'answer-key' | 'unavailable';
  isMultiPage?: boolean;
  confidence?: number;
}

/** Converts an M3 ExtractedQuestionRecord into a PracticeView-compatible QuestionRecord without fabricating answers. */
export function convertExtractedToBankQuestion(ext: ExtractedQuestionRecord): AutoBankQuestionRecord {
  const mappedType = mapExtractedTypeToPracticeType(ext.questionType);
  const hasAnswer = Boolean(ext.answer && ext.answer.trim());
  const lectureTag = ext.lectureLabel || 'Unassigned Lecture';
  const tags = [
    'auto-extracted',
    `lec:${lectureTag}`,
    `doc:${ext.documentId}`,
    `ans:${ext.answerStatus}`,
    ...(ext.sourcePages.length > 0 ? [`pages:${ext.sourcePages.join(',')}`] : []),
    ...(ext.isMultiPage ? ['multi-page'] : []),
    ...(!hasAnswer ? ['answer-unavailable'] : []),
    ...(ext.questionType === 'unknown' ? ['needs-type-review'] : []),
    ...(ext.needsReview && !ext.verifiedByUser ? ['needs-review'] : [])
  ];

  const sourceLabel = [
    ext.sourceInstitution || ext.filename,
    lectureTag,
    ext.questionNumber,
    ext.sourcePages.length > 0 ? `P${ext.sourcePages.join('-')}` : ''
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    id: ext.id,
    type: mappedType,
    examId: 'auto-extracted',
    subject: ext.subject || 'General',
    chapter: ext.chapter || 'Unsorted Chapter',
    topic: ext.topic || lectureTag,
    difficulty: 'medium',
    stem: ext.stem,
    options: ext.options.map((o) => `${o.key}: ${o.text}`),
    correctAnswer: hasAnswer ? ext.answer!.trim() : MISSING_ANSWER_SENTINEL,
    tolerance: ext.questionType === 'integer' ? 0 : 0.01,
    solution: ext.explanation ?? '',
    explanation: ext.explanation ?? undefined,
    tags,
    marksPositive: 4,
    marksNegative: mappedType === 'short-subjective' || mappedType === 'long-subjective' ? 0 : -1,
    markingPartial: mappedType === 'multi-msq',
    expectedSeconds: 120,
    source: sourceLabel,
    license: 'User-imported study material',
    isPyq: false,
    createdAt: ext.updatedAt,
    documentId: ext.documentId,
    lectureLabel: lectureTag,
    questionNumber: ext.questionNumber,
    sourcePages: ext.sourcePages,
    answerStatus: ext.answerStatus,
    isMultiPage: ext.isMultiPage,
    confidence: ext.confidence
  };
}

export interface AutoBankSyncSummary {
  totalExtracted: number;
  added: number;
  updated: number;
  duplicatesSkipped: number;
  missingAnswersCount: number;
  duplicateDetails: Array<{ incomingId: string; existingId: string; preview: string }>;
}

/**
 * Synchronizes M3 extracted_questions into the real Question Bank (`questions`) collection.
 * - Source-aware IDs preserve Lecture 01 Q1 vs Lecture 02 Q1 separately.
 * - Duplicate stems across different documents/IDs are detected & skipped by default.
 * - Never overwrites manually created questions.
 */
export async function syncExtractedQuestionsToBank(
  adapter: DatabaseAdapter,
  workspaceId: string,
  opts: { skipDuplicates?: boolean } = {}
): Promise<AutoBankSyncSummary> {
  const skipDuplicates = opts.skipDuplicates !== false;
  const [extRows, bankRows] = await Promise.all([
    adapter.listEntities(EXTRACTED_QUESTIONS_COLLECTION, workspaceId),
    adapter.listEntities(QUESTIONS_COLLECTION)
  ]);

  const existingById = new Map<string, QuestionRecord>();
  const stemToExistingId = new Map<string, string>();
  for (const r of bankRows) {
    try {
      const q = JSON.parse(r.data_json) as QuestionRecord;
      existingById.set(r.id, q);
      const fp = normalizeStemFingerprint(q.stem);
      if (fp) stemToExistingId.set(fp, r.id);
    } catch {
      // Skip malformed entry.
    }
  }

  let added = 0;
  let updated = 0;
  let duplicatesSkipped = 0;
  let missingAnswersCount = 0;
  const duplicateDetails: AutoBankSyncSummary['duplicateDetails'] = [];

  const parsedExt: ExtractedQuestionRecord[] = [];
  for (const row of extRows) {
    try {
      const ext = JSON.parse(row.data_json) as ExtractedQuestionRecord;
      if (ext.stem.trim()) parsedExt.push(ext);
    } catch {
      // Skip malformed entry.
    }
  }
  // Canonical ordering: earlier lectures & question numbers win on duplicate detection.
  parsedExt.sort((a, b) => {
    const lecCmp = (a.lectureLabel ?? '').localeCompare(b.lectureLabel ?? '', undefined, { numeric: true });
    if (lecCmp !== 0) return lecCmp;
    return a.questionOrder - b.questionOrder;
  });

  for (const ext of parsedExt) {
    const bankQ = convertExtractedToBankQuestion(ext);
    if (isMissingAnswer(bankQ)) missingAnswersCount++;

    const fp = normalizeStemFingerprint(bankQ.stem);
    const sameIdExists = existingById.has(bankQ.id);

    if (sameIdExists) {
      await adapter.upsertEntity(QUESTIONS_COLLECTION, bankQ.id, JSON.stringify(bankQ), workspaceId);
      updated++;
      continue;
    }

    const dupId = fp ? stemToExistingId.get(fp) : undefined;
    if (dupId && dupId !== bankQ.id) {
      duplicatesSkipped++;
      duplicateDetails.push({
        incomingId: bankQ.id,
        existingId: dupId,
        preview: bankQ.stem.slice(0, 72)
      });
      if (skipDuplicates) continue;
    }

    await adapter.upsertEntity(QUESTIONS_COLLECTION, bankQ.id, JSON.stringify(bankQ), workspaceId);
    existingById.set(bankQ.id, bankQ);
    if (fp) stemToExistingId.set(fp, bankQ.id);
    added++;
  }

  return {
    totalExtracted: extRows.length,
    added,
    updated,
    duplicatesSkipped,
    missingAnswersCount,
    duplicateDetails
  };
}

export interface LectureGroup {
  lectureLabel: string;
  questions: AutoBankQuestionRecord[];
}

export interface ChapterGroup {
  subject: string;
  chapter: string;
  totalQuestions: number;
  lectures: LectureGroup[];
}

/** Builds a clean Subject -> Chapter -> Lecture -> Question hierarchy from any QuestionRecord array. */
export function buildQuestionHierarchy(questions: AutoBankQuestionRecord[]): ChapterGroup[] {
  const chapterMap = new Map<string, { subject: string; chapter: string; lectureMap: Map<string, AutoBankQuestionRecord[]> }>();

  for (const q of questions) {
    const subject = q.subject || 'General';
    const chapter = q.chapter || 'Unsorted Chapter';
    const lecFromTag = (q.tags ?? []).find((t) => t.startsWith('lec:'))?.slice(4);
    const lectureLabel = q.lectureLabel || lecFromTag || q.topic || 'General';
    const chKey = `${subject.toLowerCase()}::${chapter.toLowerCase()}`;

    if (!chapterMap.has(chKey)) {
      chapterMap.set(chKey, { subject, chapter, lectureMap: new Map() });
    }
    const chEntry = chapterMap.get(chKey)!;
    if (!chEntry.lectureMap.has(lectureLabel)) {
      chEntry.lectureMap.set(lectureLabel, []);
    }
    chEntry.lectureMap.get(lectureLabel)!.push(q);
  }

  const out: ChapterGroup[] = [];
  for (const entry of chapterMap.values()) {
    const lectures: LectureGroup[] = Array.from(entry.lectureMap.entries())
      .map(([lectureLabel, list]) => ({
        lectureLabel,
        questions: [...list].sort((a, b) => (a.questionNumber ?? a.id).localeCompare(b.questionNumber ?? b.id, undefined, { numeric: true }))
      }))
      .sort((a, b) => a.lectureLabel.localeCompare(b.lectureLabel, undefined, { numeric: true }));

    out.push({
      subject: entry.subject,
      chapter: entry.chapter,
      totalQuestions: lectures.reduce((sum, l) => sum + l.questions.length, 0),
      lectures
    });
  }

  return out.sort((a, b) => a.subject.localeCompare(b.subject) || a.chapter.localeCompare(b.chapter));
}
