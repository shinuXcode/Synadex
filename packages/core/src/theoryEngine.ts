import type { DatabaseAdapter } from '@synadex/database';
import {
  EXTRACTED_THEORY_COLLECTION,
  type ExtractedTheoryRecord,
  type TheoryBlockKind
} from './intelligence';
import { QUESTIONS_COLLECTION, type AutoBankQuestionRecord } from './questionBank';

/* ============================================================================
 * M6 — Theory & Formula Intelligence (@synadex/core/theory)
 * Lazy subpath export — 0 bytes added to the 200 KB core shell bundle.
 *
 * Automatically transforms M3 extracted_theory + M4 questions into:
 * - Theory Library hierarchy: Subject -> Chapter -> Topic -> Lecture -> Content Type
 * - Chapter-wise Formula Sheets with cross-lecture duplicate detection
 *   (preserves distinct algebraic forms as variants; never invents missing
 *   units or conditions — explicitly marks absent fields as unspecified)
 * - Related-question linking (deterministic chapter/lecture/keyword overlap)
 * - Persistent bookmarks, revision status & mastery status per item
 * - Idempotent revision card generation into the real `flashcards` collection
 *   (never overwrites existing user-created or already-reviewed cards)
 * ============================================================================ */

export const THEORY_STATE_COLLECTION = 'theory_library_state';
export const FLASHCARDS_COLLECTION = 'flashcards';

export type RevisionStatus = 'unreviewed' | 'in-revision' | 'revised';
export type MasteryStatus = 'learning' | 'developing' | 'mastered';

export interface TheoryItemUserState {
  itemId: string;
  bookmarked: boolean;
  revisionStatus: RevisionStatus;
  masteryStatus: MasteryStatus;
  updatedAt: string;
}

export interface RelatedQuestionRef {
  id: string;
  questionNumber?: string;
  lectureLabel?: string;
  preview: string;
  matchReason: 'same-lecture' | 'same-chapter' | 'keyword-overlap';
  score: number;
}

export interface EnrichedTheoryItem extends ExtractedTheoryRecord {
  subjectLabel: string;
  chapterLabel: string;
  topicLabel: string;
  lectureLabelResolved: string;
  userState: TheoryItemUserState;
  relatedQuestions: RelatedQuestionRef[];
}

export interface FormulaOccurrenceRef {
  documentId: string;
  theoryId: string;
  lectureLabel: string;
  sourcePages: number[];
  confidence: number;
}

export interface ExtractedFormulaSheetItem {
  id: string;
  fingerprint: string;
  expression: string;
  name: string;
  subject: string;
  chapter: string;
  topic: string;
  lectureLabel: string;
  sourcePages: number[];
  documentId: string;
  theoryId: string;
  confidence: number;
  variables: string[];
  variablesInferred: boolean;
  units: string | null;
  conditions: string | null;
  duplicateCount: number;
  occurrences: FormulaOccurrenceRef[];
  /** True when another formula in the same chapter shares symbol set with a different expression form. */
  variantGroupKey: string | null;
  isVariantForm: boolean;
  relatedQuestions: RelatedQuestionRef[];
}

export interface ChapterFormulaSheet {
  subject: string;
  chapter: string;
  formulas: ExtractedFormulaSheetItem[];
  duplicateGroupsCount: number;
}

export interface TheoryLectureGroup {
  lectureLabel: string;
  byKind: Array<{
    kind: TheoryBlockKind;
    items: EnrichedTheoryItem[];
  }>;
}

export interface TheoryTopicGroup {
  topic: string;
  lectures: TheoryLectureGroup[];
}

export interface TheoryChapterGroup {
  subject: string;
  chapter: string;
  totalItems: number;
  topics: TheoryTopicGroup[];
}

export interface TheoryFlashcardDraft {
  id: string;
  sourceId: string;
  sourceKind: 'theory' | 'formula';
  deck: string;
  kind: 'qa' | 'formula';
  front: string;
  back: string;
  tags: string[];
}

export interface RevisionCardGenerationSummary {
  candidates: number;
  created: number;
  skippedExisting: number;
  cardIds: string[];
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was',
  'were', 'when', 'where', 'what', 'which', 'find', 'calculate', 'value', 'given',
  'about', 'using', 'then', 'than', 'also', 'each', 'only', 'body', 'object'
]);

const KNOWN_UNITS_HINT_RE = /\b(m\/s\^?2|m\/s|kg|N·m|N\.m|N|J|W|Pa|Hz|rad\/s|rad|mol|K|eV|V|A|Ω|ohm|C|F|T|Wb)\b/;

function defaultUserState(itemId: string): TheoryItemUserState {
  return {
    itemId,
    bookmarked: false,
    revisionStatus: 'unreviewed',
    masteryStatus: 'learning',
    updatedAt: new Date().toISOString()
  };
}

function slugKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'item';
}

/** Normalizes a formula expression for exact duplicate detection across lectures. */
export function normalizeFormulaFingerprint(expr: string): string {
  return expr
    .toLowerCase()
    .replace(/\\(?:left|right|text|mathrm|mathbf|displaystyle|,|;|!)/g, '')
    .replace(/\$+/g, '')
    .replace(/\\(?:cdot|times)/g, '*')
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/[{}]/g, '')
    // Unify implicit & explicit scalar multiplication (e.g. "I α", "I · α", "I * α"), keeping digit*digit intact.
    .replace(/(?<=[a-z\p{Script=Greek})])\*(?=[a-z\p{Script=Greek}(])/gu, '')
    .replace(/(?<=\d)\*(?=[a-z\p{Script=Greek}(])/gu, '')
    .trim();
}

/** Extracts single-letter algebraic symbols to identify distinct forms of related formulas (e.g. F=ma vs a=F/m). */
function extractSymbolSetKey(expr: string): string | null {
  const cleaned = expr
    .replace(/\\(?:frac|sqrt|sin|cos|tan|log|ln|lim|sum|int|left|right|text|mathrm)/g, ' ')
    .replace(/[^a-zA-Zα-ωΑ-ΩΔτθλμπω]+/g, ' ');
  const tokens = cleaned
    .split(/\s+/)
    .filter((t) => t.length === 1 && !['d', 'x'].includes(t));
  const unique = Array.from(new Set(tokens)).sort();
  return unique.length >= 2 ? unique.join('') : null;
}

/** Extracts explicit variable symbols from a formula expression (marked inferred = true, zero invented meanings). */
export function extractFormulaVariables(expr: string): string[] {
  const cleaned = expr
    .replace(/\\(?:frac|sqrt|sin|cos|tan|cot|sec|csc|log|ln|exp|lim|sum|int|partial|left|right|text|mathrm)/g, ' ')
    .replace(/\b(?:sin|cos|tan|log|ln|exp|lim|const|max|min)\b/gi, ' ');
  const hits = cleaned.match(/[a-zA-Zα-ωΑ-ΩΔτθλμπω_]+/g) ?? [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const h of hits) {
    const token = h.replace(/^_+|_+$/g, '');
    if (!token || token.length > 5) continue;
    if (seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out;
}

function tokenizeKeywords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return new Set(words);
}

/**
 * Deterministic related-question linker.
 * Links questions from the same lecture, chapter, or with meaningful keyword overlap.
 */
export function findRelatedQuestions(
  target: {
    subject: string;
    chapter: string;
    lectureLabel: string;
    text: string;
  },
  questions: AutoBankQuestionRecord[],
  maxResults = 5
): RelatedQuestionRef[] {
  const targetSub = target.subject.toLowerCase();
  const targetCh = target.chapter.toLowerCase();
  const targetLec = target.lectureLabel.toLowerCase();
  const targetTokens = tokenizeKeywords(target.text);

  const scored: RelatedQuestionRef[] = [];
  for (const q of questions) {
    const qSub = (q.subject || '').toLowerCase();
    const qCh = (q.chapter || '').toLowerCase();
    const qLecTag = (q.tags ?? []).find((t) => t.startsWith('lec:'))?.slice(4) ?? '';
    const qLec = (q.lectureLabel || qLecTag || q.topic || '').toLowerCase();

    let score = 0;
    let matchReason: RelatedQuestionRef['matchReason'] | null = null;

    if (targetSub && qSub === targetSub && targetCh && qCh === targetCh) {
      if (targetLec && qLec && qLec === targetLec) {
        score += 5;
        matchReason = 'same-lecture';
      } else {
        score += 3;
        matchReason = 'same-chapter';
      }
    }

    if (targetTokens.size > 0) {
      const qTokens = tokenizeKeywords(`${q.stem} ${q.topic ?? ''} ${q.chapter ?? ''}`);
      let overlap = 0;
      for (const tok of targetTokens) {
        if (qTokens.has(tok)) overlap++;
      }
      if (overlap >= 2 || (score > 0 && overlap >= 1)) {
        score += overlap;
        if (!matchReason) matchReason = 'keyword-overlap';
      }
    }

    if (matchReason && score >= 2) {
      const safePreview = q.stem
        .replace(/\b(?:Correct\s+(?:Answer|Option)|Final\s+Answer|Ans(?:wer)?|Sol(?:ution|n)?|Explanation)\s*[:.=–-][\s\S]*$/i, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 96);
      scored.push({
        id: q.id,
        questionNumber: q.questionNumber,
        lectureLabel: q.lectureLabel || qLecTag || undefined,
        preview: safePreview,
        matchReason,
        score
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || (a.questionNumber ?? a.id).localeCompare(b.questionNumber ?? b.id, undefined, { numeric: true }))
    .slice(0, maxResults);
}

/** Enriches raw M3 ExtractedTheoryRecord items with resolved hierarchy labels, user state, and related questions. */
export function buildEnrichedTheoryItems(
  theoryItems: ExtractedTheoryRecord[],
  userStates: Map<string, TheoryItemUserState>,
  questions: AutoBankQuestionRecord[]
): EnrichedTheoryItem[] {
  return theoryItems.map((t) => {
    const subjectLabel = t.subject?.trim() || 'General';
    const chapterLabel = t.chapter?.trim() || 'Unsorted Chapter';
    const topicLabel = t.topic?.trim() || t.lectureLabel?.trim() || 'Core Topic';
    const lectureLabelResolved = t.lectureLabel?.trim() || 'Unassigned Lecture';
    const userState = userStates.get(t.id) ?? defaultUserState(t.id);
    const relatedQuestions = findRelatedQuestions(
      {
        subject: subjectLabel,
        chapter: chapterLabel,
        lectureLabel: lectureLabelResolved,
        text: `${t.title} ${t.content} ${t.formulas.join(' ')}`
      },
      questions
    );

    return {
      ...t,
      subjectLabel,
      chapterLabel,
      topicLabel,
      lectureLabelResolved,
      userState,
      relatedQuestions
    };
  });
}

/** Builds the strict Subject -> Chapter -> Topic -> Lecture -> Content Type hierarchy. */
export function buildTheoryHierarchy(items: EnrichedTheoryItem[]): TheoryChapterGroup[] {
  const chMap = new Map<
    string,
    {
      subject: string;
      chapter: string;
      topicMap: Map<string, Map<string, Map<TheoryBlockKind, EnrichedTheoryItem[]>>>;
    }
  >();

  for (const item of items) {
    const chKey = `${item.subjectLabel.toLowerCase()}::${item.chapterLabel.toLowerCase()}`;
    if (!chMap.has(chKey)) {
      chMap.set(chKey, {
        subject: item.subjectLabel,
        chapter: item.chapterLabel,
        topicMap: new Map()
      });
    }
    const ch = chMap.get(chKey)!;
    if (!ch.topicMap.has(item.topicLabel)) {
      ch.topicMap.set(item.topicLabel, new Map());
    }
    const lecMap = ch.topicMap.get(item.topicLabel)!;
    if (!lecMap.has(item.lectureLabelResolved)) {
      lecMap.set(item.lectureLabelResolved, new Map());
    }
    const kindMap = lecMap.get(item.lectureLabelResolved)!;
    if (!kindMap.has(item.kind)) {
      kindMap.set(item.kind, []);
    }
    kindMap.get(item.kind)!.push(item);
  }

  const chapters: TheoryChapterGroup[] = [];
  for (const entry of chMap.values()) {
    let totalItems = 0;
    const topics: TheoryTopicGroup[] = [];

    for (const [topic, lecMap] of entry.topicMap.entries()) {
      const lectures: TheoryLectureGroup[] = [];
      for (const [lectureLabel, kindMap] of lecMap.entries()) {
        const byKind = Array.from(kindMap.entries())
          .map(([kind, list]) => {
            totalItems += list.length;
            const sorted = [...list].sort(
              (a, b) => (a.sourcePages[0] ?? 0) - (b.sourcePages[0] ?? 0) || a.title.localeCompare(b.title)
            );
            return { kind, items: sorted };
          })
          .sort((a, b) => a.kind.localeCompare(b.kind));
        lectures.push({ lectureLabel, byKind });
      }
      lectures.sort((a, b) => a.lectureLabel.localeCompare(b.lectureLabel, undefined, { numeric: true }));
      topics.push({ topic, lectures });
    }
    topics.sort((a, b) => a.topic.localeCompare(b.topic));

    chapters.push({
      subject: entry.subject,
      chapter: entry.chapter,
      totalItems,
      topics
    });
  }

  return chapters.sort((a, b) => a.subject.localeCompare(b.subject) || a.chapter.localeCompare(b.chapter));
}

function extractExplicitCondition(content: string): string | null {
  const m = content.match(/\b(?:when|valid\s+for|for|provided|condition|assumes?|only\s+if)\s+([^.;\n]{4,80})/i);
  return m ? m[0].trim() : null;
}

/**
 * Extracts chapter-wise formula sheets from M3 theory records.
 * - Detects exact duplicate formulas across lectures and merges provenance refs.
 * - Preserves distinct algebraic forms sharing the same symbol set as variants.
 * - Never invents missing variable meanings or conditions.
 */
export function buildChapterFormulaSheets(
  theoryItems: EnrichedTheoryItem[],
  questions: AutoBankQuestionRecord[]
): ChapterFormulaSheet[] {
  const byChapter = new Map<string, { subject: string; chapter: string; byFp: Map<string, ExtractedFormulaSheetItem> }>();

  const pushFormula = (t: EnrichedTheoryItem, rawExpr: string, candidateName: string) => {
    const expr = rawExpr.replace(/^\$+|\$+$/g, '').trim();
    if (!expr || expr.length < 3 || !/[=∫∑√α-ωΔτθλμπω]/.test(expr)) return;

    const fp = normalizeFormulaFingerprint(expr);
    if (!fp) return;

    const chKey = `${t.subjectLabel.toLowerCase()}::${t.chapterLabel.toLowerCase()}`;
    if (!byChapter.has(chKey)) {
      byChapter.set(chKey, { subject: t.subjectLabel, chapter: t.chapterLabel, byFp: new Map() });
    }
    const ch = byChapter.get(chKey)!;

    const occurrence: FormulaOccurrenceRef = {
      documentId: t.documentId,
      theoryId: t.id,
      lectureLabel: t.lectureLabelResolved,
      sourcePages: t.sourcePages,
      confidence: t.confidence
    };

    const existing = ch.byFp.get(fp);
    if (existing) {
      const alreadySameLec = existing.occurrences.some(
        (o) => o.documentId === occurrence.documentId && o.lectureLabel === occurrence.lectureLabel && o.sourcePages.join(',') === occurrence.sourcePages.join(',')
      );
      if (!alreadySameLec) {
        existing.occurrences.push(occurrence);
        existing.duplicateCount = existing.occurrences.length;
      }
      if (t.confidence > existing.confidence) existing.confidence = t.confidence;
      return;
    }

    const unitMatch = t.content.match(KNOWN_UNITS_HINT_RE);
    const vars = extractFormulaVariables(expr);
    const symbolKey = extractSymbolSetKey(expr);
    const relatedQuestions = findRelatedQuestions(
      {
        subject: t.subjectLabel,
        chapter: t.chapterLabel,
        lectureLabel: t.lectureLabelResolved,
        text: `${candidateName} ${expr} ${t.topicLabel}`
      },
      questions
    );

    ch.byFp.set(fp, {
      id: `fml:${slugKey(chKey)}:${slugKey(fp)}`,
      fingerprint: fp,
      expression: expr,
      name: candidateName && candidateName.toLowerCase() !== 'formula' ? candidateName : `${t.topicLabel} Formula`,
      subject: t.subjectLabel,
      chapter: t.chapterLabel,
      topic: t.topicLabel,
      lectureLabel: t.lectureLabelResolved,
      sourcePages: [...t.sourcePages],
      documentId: t.documentId,
      theoryId: t.id,
      confidence: t.confidence,
      variables: vars,
      variablesInferred: vars.length > 0,
      units: unitMatch ? unitMatch[1]! : null,
      conditions: extractExplicitCondition(t.content),
      duplicateCount: 1,
      occurrences: [occurrence],
      variantGroupKey: symbolKey,
      isVariantForm: false,
      relatedQuestions
    });
  };

  for (const t of theoryItems) {
    if (t.kind === 'formula') {
      const primary = t.formulas[0] ?? t.content;
      pushFormula(t, primary, t.title);
      for (let i = 1; i < t.formulas.length; i++) {
        pushFormula(t, t.formulas[i]!, `${t.title} (${i + 1})`);
      }
    } else if (t.formulas.length > 0) {
      for (const expr of t.formulas) {
        pushFormula(t, expr, t.title);
      }
    }
  }

  const sheets: ChapterFormulaSheet[] = [];
  for (const ch of byChapter.values()) {
    const formulas = Array.from(ch.byFp.values());

    // Flag distinct algebraic forms sharing the same symbol set (preserve both forms!).
    const symbolCounts = new Map<string, number>();
    for (const f of formulas) {
      if (f.variantGroupKey) {
        symbolCounts.set(f.variantGroupKey, (symbolCounts.get(f.variantGroupKey) ?? 0) + 1);
      }
    }
    for (const f of formulas) {
      if (f.variantGroupKey && (symbolCounts.get(f.variantGroupKey) ?? 0) > 1) {
        f.isVariantForm = true;
      }
    }

    formulas.sort((a, b) => a.lectureLabel.localeCompare(b.lectureLabel, undefined, { numeric: true }) || a.name.localeCompare(b.name));

    sheets.push({
      subject: ch.subject,
      chapter: ch.chapter,
      formulas,
      duplicateGroupsCount: formulas.filter((f) => f.duplicateCount > 1).length
    });
  }

  return sheets.sort((a, b) => a.subject.localeCompare(b.subject) || a.chapter.localeCompare(b.chapter));
}

/** Builds deterministic flashcard drafts for a theory item (qa) or formula (formula recall). */
export function buildRevisionCardDrafts(
  theoryItems: EnrichedTheoryItem[],
  formulaSheets: ChapterFormulaSheet[]
): TheoryFlashcardDraft[] {
  const drafts: TheoryFlashcardDraft[] = [];

  for (const t of theoryItems) {
    if (t.kind === 'homework' || t.kind === 'formula') continue;
    const content = t.content.trim();
    if (content.length < 10) continue;
    const pageRef = t.sourcePages.length > 0 ? `P${t.sourcePages.join(', ')}` : 'imported';
    drafts.push({
      id: `auto-fc:theory:${t.id}`,
      sourceId: t.id,
      sourceKind: 'theory',
      deck: `${t.subjectLabel} — ${t.chapterLabel}`,
      kind: 'qa',
      front: `[${t.kind.toUpperCase()}] ${t.title} (${t.lectureLabelResolved})`,
      back: `${content}\n\nSource: ${t.lectureLabelResolved} · ${pageRef}`,
      tags: ['auto-theory', `kind:${t.kind}`, `doc:${t.documentId}`, `lec:${t.lectureLabelResolved}`]
    });
  }

  for (const sheet of formulaSheets) {
    for (const f of sheet.formulas) {
      const pageRef = f.sourcePages.length > 0 ? `P${f.sourcePages.join(', ')}` : 'imported';
      const metaLines = [
        f.units ? `Units: ${f.units}` : 'Units: Not specified in source',
        f.conditions ? `Conditions: ${f.conditions}` : 'Conditions: Not specified in source',
        `Source: ${f.lectureLabel} · ${pageRef}`
      ];
      drafts.push({
        id: `auto-fc:formula:${f.id}`,
        sourceId: f.id,
        sourceKind: 'formula',
        deck: `${f.subject} — ${f.chapter} (Formulas)`,
        kind: 'formula',
        front: `Formula Recall: ${f.name} (${f.topic})`,
        back: `$${f.expression}$\n\n${metaLines.join(' · ')}`,
        tags: ['auto-formula', `doc:${f.documentId}`, `lec:${f.lectureLabel}`]
      });
    }
  }

  return drafts;
}

/**
 * Persists generated revision cards idempotently into `flashcards`.
 * Never overwrites existing cards (preserves user edits & FSRS review progress).
 */
export async function syncRevisionCardsToFlashcards(
  adapter: DatabaseAdapter,
  workspaceId: string,
  drafts: TheoryFlashcardDraft[],
  createInitialFsrsState: () => unknown
): Promise<RevisionCardGenerationSummary> {
  const existingRows = await adapter.listEntities(FLASHCARDS_COLLECTION, workspaceId);
  const existingIds = new Set(existingRows.map((r) => r.id));

  let created = 0;
  let skippedExisting = 0;
  const cardIds: string[] = [];

  for (const d of drafts) {
    cardIds.push(d.id);
    if (existingIds.has(d.id)) {
      skippedExisting++;
      continue;
    }
    const payload = {
      deck: d.deck,
      kind: d.kind,
      front: d.front,
      back: d.back,
      tags: d.tags,
      fsrsState: createInitialFsrsState()
    };
    await adapter.upsertEntity(FLASHCARDS_COLLECTION, d.id, JSON.stringify(payload), workspaceId);
    existingIds.add(d.id);
    created++;
  }

  return {
    candidates: drafts.length,
    created,
    skippedExisting,
    cardIds
  };
}

export interface LoadedTheoryLibrary {
  items: EnrichedTheoryItem[];
  hierarchy: TheoryChapterGroup[];
  formulaSheets: ChapterFormulaSheet[];
  totalFormulas: number;
  duplicateFormulasCount: number;
  bookmarkedCount: number;
  revisedCount: number;
}

/** Loads M3 theory, M6 user states, and M4 questions from the single active database engine. */
export async function loadTheoryLibrary(
  adapter: DatabaseAdapter,
  workspaceId: string
): Promise<LoadedTheoryLibrary> {
  const [theoryRows, stateRows, qRows] = await Promise.all([
    adapter.listEntities(EXTRACTED_THEORY_COLLECTION, workspaceId),
    adapter.listEntities(THEORY_STATE_COLLECTION, workspaceId),
    adapter.listEntities(QUESTIONS_COLLECTION)
  ]);

  const rawTheory: ExtractedTheoryRecord[] = [];
  for (const r of theoryRows) {
    try {
      rawTheory.push(JSON.parse(r.data_json) as ExtractedTheoryRecord);
    } catch {
      // Skip malformed entry.
    }
  }

  const userStates = new Map<string, TheoryItemUserState>();
  for (const r of stateRows) {
    try {
      const s = JSON.parse(r.data_json) as TheoryItemUserState;
      userStates.set(s.itemId, s);
    } catch {
      // Skip malformed entry.
    }
  }

  const questions: AutoBankQuestionRecord[] = [];
  for (const r of qRows) {
    try {
      questions.push(JSON.parse(r.data_json) as AutoBankQuestionRecord);
    } catch {
      // Skip malformed entry.
    }
  }

  const items = buildEnrichedTheoryItems(rawTheory, userStates, questions);
  const hierarchy = buildTheoryHierarchy(items);
  const formulaSheets = buildChapterFormulaSheets(items, questions);

  const totalFormulas = formulaSheets.reduce((sum, s) => sum + s.formulas.length, 0);
  const duplicateFormulasCount = formulaSheets.reduce((sum, s) => sum + s.duplicateGroupsCount, 0);
  const bookmarkedCount = items.filter((i) => i.userState.bookmarked).length;
  const revisedCount = items.filter((i) => i.userState.revisionStatus === 'revised').length;

  return {
    items,
    hierarchy,
    formulaSheets,
    totalFormulas,
    duplicateFormulasCount,
    bookmarkedCount,
    revisedCount
  };
}

export interface RelatedTheoryRef {
  id: string;
  kind: TheoryBlockKind;
  title: string;
  content: string;
  formulas: string[];
  lectureLabel: string;
  sourcePages: number[];
  score: number;
}

/** Deterministic linker returning related theory & formula items for post-submission CBT review. */
export function findRelatedTheoryForQuestion(
  q: { subject?: string; chapter?: string; lectureLabel?: string | null; stem: string; tags?: string[] },
  theoryItems: ExtractedTheoryRecord[],
  maxResults = 3
): RelatedTheoryRef[] {
  const qSub = (q.subject || '').toLowerCase();
  const qCh = (q.chapter || '').toLowerCase();
  const qLecTag = (q.tags ?? []).find((t) => t.startsWith('lec:'))?.slice(4) ?? '';
  const qLec = (q.lectureLabel || qLecTag || '').toLowerCase();
  const qTokens = tokenizeKeywords(q.stem);

  const scored: RelatedTheoryRef[] = [];
  for (const t of theoryItems) {
    const tSub = (t.subject || '').toLowerCase();
    const tCh = (t.chapter || '').toLowerCase();
    const tLec = (t.lectureLabel || '').toLowerCase();

    let score = 0;
    if (qSub && tSub === qSub && qCh && tCh === qCh) {
      score += qLec && tLec && tLec === qLec ? 5 : 3;
    }
    if (qTokens.size > 0) {
      const tTokens = tokenizeKeywords(`${t.title} ${t.content} ${t.formulas.join(' ')}`);
      let overlap = 0;
      for (const tok of qTokens) {
        if (tTokens.has(tok)) overlap++;
      }
      if (overlap >= 2 || (score > 0 && overlap >= 1)) score += overlap;
    }
    if (score >= 2) {
      scored.push({
        id: t.id,
        kind: t.kind,
        title: t.title,
        content: t.content.slice(0, 220),
        formulas: t.formulas.slice(0, 3),
        lectureLabel: t.lectureLabel || 'Unassigned Lecture',
        sourcePages: t.sourcePages,
        score
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || (a.sourcePages[0] ?? 0) - (b.sourcePages[0] ?? 0))
    .slice(0, maxResults);
}

/** Formats a chapter formula sheet as clean offline Markdown (zero invented metadata). */
export function formatFormulaSheetMarkdown(sheet: ChapterFormulaSheet): string {
  const lines: string[] = [
    `# ${sheet.subject} — ${sheet.chapter} Formula Sheet`,
    '',
    `Generated offline by Synadex (v1.0) · ${sheet.formulas.length} unique formula(s)` +
      (sheet.duplicateGroupsCount > 0 ? ` · ${sheet.duplicateGroupsCount} cross-lecture duplicate(s) merged` : ''),
    ''
  ];

  for (const f of sheet.formulas) {
    lines.push(`## ${f.name}`);
    lines.push('');
    lines.push(`$$${f.expression}$$`);
    lines.push('');
    lines.push(`- **Variables:** ${f.variables.length > 0 ? `${f.variables.join(', ')} (symbols inferred from expression)` : 'Not specified in source'}`);
    lines.push(`- **Units:** ${f.units ?? 'Not specified in source'}`);
    lines.push(`- **Conditions:** ${f.conditions ?? 'Not specified in source'}`);
    lines.push(`- **Confidence:** ${Math.round(f.confidence * 100)}%`);
    const prov = f.occurrences
      .map((o) => `${o.lectureLabel}${o.sourcePages.length ? ` P${o.sourcePages.join(',')}` : ''}`)
      .join(' · ');
    lines.push(`- **Source:** ${prov}`);
    if (f.isVariantForm) lines.push('- **Note:** Variant algebraic form preserved alongside related equation(s).');
    if (f.relatedQuestions.length > 0) {
      lines.push(`- **Related Questions:** ${f.relatedQuestions.map((rq) => rq.questionNumber ?? 'Q').join(', ')}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export async function saveTheoryItemUserState(
  adapter: DatabaseAdapter,
  workspaceId: string,
  state: TheoryItemUserState
): Promise<TheoryItemUserState> {
  const next: TheoryItemUserState = {
    ...state,
    updatedAt: new Date().toISOString()
  };
  await adapter.upsertEntity(THEORY_STATE_COLLECTION, next.itemId, JSON.stringify(next), workspaceId);
  return next;
}
