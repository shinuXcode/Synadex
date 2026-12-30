import type { DatabaseAdapter } from '@synadex/database';
import { gradeQuestion, type QuestionRecord } from './domains';
import type { DocumentPageRegion, NormalizedBBox } from './ocr';
import { isMissingAnswer } from './questionBank';

/* ============================================================================
 * M5 — Hidden Answer & Practice Engine (@synadex/core/practice)
 * Lazy subpath export — 0 bytes added to the 200 KB core shell bundle.
 *
 * Strict Practice-Mode Guarantees:
 * - Zero answer/explanation leakage in stems, options, tags, or ARIA labels.
 * - Visual answer/solution region bbox masking on original lecture pages.
 * - Missing-answer questions (__AWAITING_VERIFICATION__) never penalize
 *   students with negative marks or fake mistake entries.
 * - Real persisted per-question attempt history for retry & M11 analytics.
 * ============================================================================ */

export const QUESTION_ATTEMPTS_COLLECTION = 'question_attempts';

export type PracticeGradeStatus =
  | 'correct'
  | 'partial'
  | 'incorrect'
  | 'unattempted'
  | 'awaiting-verification';

export interface SafePracticeQuestion {
  id: string;
  type: QuestionRecord['type'];
  subject: string;
  chapter: string;
  topic: string;
  difficulty: QuestionRecord['difficulty'];
  stem: string;
  options: string[];
  marksPositive: number;
  marksNegative: number;
  expectedSeconds: number;
  sourceDocumentId: string | null;
  sourcePages: number[];
  lectureLabel: string | null;
  answerUnavailable: boolean;
  // Intentionally omits correctAnswer, solution, explanation, and answer-bearing tags!
}

export interface QuestionAttemptHistoryItem {
  questionId: string;
  submittedAnswer: string;
  status: PracticeGradeStatus;
  marks: number;
  maxMarks: number;
  timeSpentSeconds: number;
  attemptedAt: string;
  sessionTitle: string;
}

const INLINE_LEAK_RE = /\b(?:Correct\s+(?:Answer|Option)|Final\s+Answer|Ans(?:wer)?|Sol(?:ution|n)?|Explanation)\s*[:.=–-][\s\S]*$/i;
const ANSWER_REGION_START_RE = /^(?:Correct\s+(?:Answer|Option)|Final\s+Answer|Ans(?:wer)?|Sol(?:ution|n)?|Explanation|Hint|Proof|उत्तर|हल)\s*[:.=–-]?/i;
const SECTION_BOUNDARY_RE = /^(?:def(?:inition)?|theorem|lemma|law|principle|formula|derivation|note|homework|assignment|dpp|concept|summary|example)\s*[:.\-–]/i;

function scrubPracticeText(raw: string): string {
  return raw.replace(INLINE_LEAK_RE, '').trim();
}

export function extractSourceMetaFromTags(tags: string[] = []): {
  sourceDocumentId: string | null;
  sourcePages: number[];
  lectureLabel: string | null;
} {
  let sourceDocumentId: string | null = null;
  let lectureLabel: string | null = null;
  const sourcePages: number[] = [];

  for (const tag of tags) {
    if (tag.startsWith('doc:')) sourceDocumentId = tag.slice(4) || null;
    else if (tag.startsWith('lec:')) lectureLabel = tag.slice(4) || null;
    else if (tag.startsWith('pages:')) {
      for (const part of tag.slice(6).split(',')) {
        const n = Number(part);
        if (Number.isInteger(n) && n > 0 && !sourcePages.includes(n)) sourcePages.push(n);
      }
    }
  }
  return { sourceDocumentId, sourcePages: sourcePages.sort((a, b) => a - b), lectureLabel };
}

/**
 * Strips ALL answer/explanation/solution data from a QuestionRecord before
 * handing it to Practice Mode UI, previews, or accessibility attributes.
 */
export function sanitizeQuestionForPractice(q: QuestionRecord): SafePracticeQuestion {
  const { sourceDocumentId, sourcePages, lectureLabel } = extractSourceMetaFromTags(q.tags);
  return {
    id: q.id,
    type: q.type,
    subject: q.subject,
    chapter: q.chapter,
    topic: q.topic,
    difficulty: q.difficulty,
    stem: scrubPracticeText(q.stem),
    options: q.options.map((opt) => scrubPracticeText(opt)),
    marksPositive: q.marksPositive,
    marksNegative: q.marksNegative,
    expectedSeconds: q.expectedSeconds,
    sourceDocumentId,
    sourcePages,
    lectureLabel,
    answerUnavailable: isMissingAnswer(q)
  };
}

/**
 * Grades a question while gracefully handling missing answers:
 * - If answer is unavailable (`__AWAITING_VERIFICATION__`), returns `awaiting-verification`
 *   with `0` marks (NEVER deducts negative marks or flags as wrong).
 * - Otherwise delegates to existing `gradeQuestion` (preserving JEE Adv partial/negative rules).
 */
export function gradePracticeSubmission(
  q: QuestionRecord,
  userAnswer: string,
  override?: { marksPositive?: number; marksNegative?: number; markingPartial?: boolean }
): { status: PracticeGradeStatus; marks: number; maxMarks: number } {
  const maxMarks = override?.marksPositive ?? q.marksPositive;
  if (isMissingAnswer(q)) {
    return { status: 'awaiting-verification', marks: 0, maxMarks: 0 };
  }
  const graded = gradeQuestion(q, userAnswer, override);
  return { status: graded.status, marks: graded.marks, maxMarks };
}

/**
 * Detects normalized bounding boxes (0..1) on an OCR page that contain answers,
 * teacher solutions, explanations, or hints so Practice Mode can redact them visually.
 */
export function detectAnswerMaskRegions(
  regions: DocumentPageRegion[],
  questionNumber?: string
): NormalizedBBox[] {
  if (regions.length === 0) return [];
  const masks: NormalizedBBox[] = [];
  let inAnswerZone = false;
  let matchingQuestionSeen = !questionNumber;
  const targetNum = questionNumber?.replace(/\D+/g, '') ?? '';

  for (const r of regions) {
    const txt = r.text.trim();
    if (!txt) continue;

    // Track whether we're inside the requested question when questionNumber is supplied
    const qStart = txt.match(/^(?:Q(?:ues(?:tion)?)?\.?\s*(\d{1,3})|(\d{1,3})\.)\s*/i);
    if (qStart) {
      const seenNum = (qStart[1] ?? qStart[2] ?? '').replace(/^0+/, '');
      if (targetNum && seenNum === targetNum.replace(/^0+/, '')) {
        matchingQuestionSeen = true;
        inAnswerZone = false;
        continue;
      }
      if (inAnswerZone && matchingQuestionSeen) {
        // Next question starts — stop masking this answer block
        inAnswerZone = false;
        if (targetNum) matchingQuestionSeen = false;
        continue;
      }
    }

    if (matchingQuestionSeen && ANSWER_REGION_START_RE.test(txt)) {
      inAnswerZone = true;
      masks.push(r.bbox);
      continue;
    }

    if (inAnswerZone) {
      // Stop on explicit theory heading or new section boundary so non-answer notes remain visible
      if (r.kind === 'heading' || SECTION_BOUNDARY_RE.test(txt)) {
        inAnswerZone = false;
        continue;
      }
      masks.push(r.bbox);
    }
  }

  return masks;
}

/** Records a completed submission into persistent per-question attempt history. */
export async function recordQuestionAttempt(
  adapter: DatabaseAdapter,
  workspaceId: string,
  item: QuestionAttemptHistoryItem
): Promise<string> {
  const id = `att-${item.questionId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await adapter.upsertEntity(QUESTION_ATTEMPTS_COLLECTION, id, JSON.stringify(item), workspaceId);
  return id;
}

export async function listQuestionAttempts(
  adapter: DatabaseAdapter,
  questionId?: string,
  workspaceId?: string
): Promise<QuestionAttemptHistoryItem[]> {
  const rows = await adapter.listEntities(QUESTION_ATTEMPTS_COLLECTION, workspaceId);
  const out: QuestionAttemptHistoryItem[] = [];
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.data_json) as QuestionAttemptHistoryItem;
      if (!questionId || parsed.questionId === questionId) out.push(parsed);
    } catch {
      // Skip malformed entry.
    }
  }
  return out.sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt));
}
