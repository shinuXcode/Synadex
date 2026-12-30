import { generateId, nowMs, type DocumentRecord } from '@synadex/shared';
import type { DatabaseAdapter } from '@synadex/database';
import { detectMathExpressions, type DocumentPageOcrRecord, type NormalizedBBox } from './ocr';
import { detectDocumentHintsFromFilename } from './documents';

/* ============================================================================
 * M3 — Document Intelligence Engine (@synadex/core/intelligence)
 * Lazy subpath export — 0 bytes added to the 200 KB core shell bundle.
 *
 * Automatically transforms M2 document_pages into structured, source-linked:
 * - Questions (numbering, stem, options, inferred type, multi-page stitching)
 * - Separated Answers & Teacher Explanations (zero leakage into stem/options)
 * - Answer-Key matching from later pages (never fabricates missing answers)
 * - Theory blocks (definitions, laws, theorems, derivations, notes, homework)
 * - Formulas (with source-page & lecture provenance)
 * - Review Inbox items for uncertain/ambiguous extractions
 * ============================================================================ */

export const EXTRACTIONS_COLLECTION = 'document_extractions';
export const EXTRACTED_QUESTIONS_COLLECTION = 'extracted_questions';
export const EXTRACTED_THEORY_COLLECTION = 'extracted_theory';
export const REVIEW_INBOX_COLLECTION = 'review_inbox';

export type ExtractedQuestionType =
  | 'single-mcq'
  | 'multi-msq'
  | 'integer'
  | 'numerical'
  | 'decimal'
  | 'true-false'
  | 'assertion-reason'
  | 'match-matrix'
  | 'fill-blank'
  | 'short-subjective'
  | 'long-subjective'
  | 'case-study'
  | 'paragraph'
  | 'diagram-based'
  | 'unknown';

export type ExtractedAnswerStatus = 'teacher-provided' | 'answer-key' | 'unavailable';

export type TheoryBlockKind =
  | 'definition'
  | 'concept'
  | 'law'
  | 'principle'
  | 'theorem'
  | 'derivation'
  | 'example'
  | 'formula'
  | 'note'
  | 'observation'
  | 'exception'
  | 'trick'
  | 'common-mistake'
  | 'homework';

export interface ExtractedOption {
  key: string;
  text: string;
}

export interface SourceBBoxRef {
  pageNumber: number;
  bbox: NormalizedBBox;
}

export interface ExtractedQuestionRecord {
  id: string;
  documentId: string;
  workspaceId: string;
  filename: string;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  lectureLabel: string | null;
  sourceInstitution: string | null;
  questionNumber: string;
  questionOrder: number;
  questionType: ExtractedQuestionType;
  stem: string;
  options: ExtractedOption[];
  answer: string | null;
  explanation: string | null;
  answerStatus: ExtractedAnswerStatus;
  answerSourcePages: number[];
  sourcePages: number[];
  isMultiPage: boolean;
  bboxes: SourceBBoxRef[];
  confidence: number;
  needsReview: boolean;
  reviewReasons: string[];
  extractionMethod: 'deterministic-layout-v1';
  verifiedByUser: boolean;
  userCorrected: boolean;
  updatedAt: string;
}

export interface ExtractedTheoryRecord {
  id: string;
  documentId: string;
  workspaceId: string;
  filename: string;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  lectureLabel: string | null;
  kind: TheoryBlockKind;
  title: string;
  content: string;
  formulas: string[];
  sourcePages: number[];
  bboxes: SourceBBoxRef[];
  confidence: number;
  needsReview: boolean;
  reviewReasons: string[];
  extractionMethod: 'deterministic-layout-v1';
  verifiedByUser: boolean;
  updatedAt: string;
}

export interface ReviewInboxItem {
  id: string;
  documentId: string;
  workspaceId: string;
  itemKind: 'question' | 'theory' | 'metadata';
  itemId: string;
  title: string;
  reason: string;
  sourcePages: number[];
  severity: 'high' | 'medium' | 'low';
  resolved: boolean;
  createdAt: string;
}

export interface DetectedLectureMetadata {
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  lectureLabel: string | null;
  sourceInstitution: string | null;
  confidence: number;
  needsReview: boolean;
  reasons: string[];
}

export interface DocumentExtractionSummary {
  documentId: string;
  filename: string;
  metadata: DetectedLectureMetadata;
  pagesAnalyzed: number;
  questionsCount: number;
  answersFoundCount: number;
  answersMissingCount: number;
  answerKeyMatchedCount: number;
  multiPageQuestionsCount: number;
  theoryCount: number;
  formulasCount: number;
  reviewCount: number;
  extractedAt: string;
}

export interface DocumentIntelligenceOutput {
  summary: DocumentExtractionSummary;
  questions: ExtractedQuestionRecord[];
  theory: ExtractedTheoryRecord[];
  reviewItems: ReviewInboxItem[];
}

interface PositionedLine {
  text: string;
  pageNumber: number;
  bbox: NormalizedBBox | null;
}

const NOISE_FOOTER_RE = /^(?:page\s*\d+(?:\s*(?:of|\/)\s*\d+)?|\d+\s*\/\s*\d+|[-–—]\s*\d+\s*[-–—]|\d{1,3})$/i;

const QUESTION_START_RE =
  /^(?:(?:Q(?:ues(?:tion)?)?|Pr(?:oblem)?|प्रश्न)\.?\s*(\d{1,3}(?:\s*\([a-z0-9]+\))?)\s*[:.)\-–]?\s*|(\d{1,3})\.\s+(?=[A-Z\p{Script=Devanagari}"'(]))(.*)$/iu;

const ANSWER_LINE_RE =
  /^(?:Correct\s+(?:Answer|Option)|Final\s+Answer|Ans(?:wer)?|उत्तर)\s*[:.\-=]\s*(.+)$/i;

const SOLUTION_LINE_RE =
  /^(?:Sol(?:ution|n)?|Explanation|Exp|Hint|Proof|हल|व्याख्या)\s*[:.\-–]?\s*(.*)$/i;

const ANSWER_KEY_HEADER_RE = /^(?:answer\s*key|ans\.?\s*key|answers|उत्तर\s*कुंजी)\s*[:\-–]?\s*$/i;

const THEORY_PATTERNS: ReadonlyArray<{ kind: TheoryBlockKind; re: RegExp; defaultTitle: string }> = [
  { kind: 'definition', re: /^(?:def(?:inition)?|परिभाषा)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Definition' },
  { kind: 'theorem', re: /^(?:theorem|lemma|corollary|प्रमेय)\s*[:.\-–]?\s*(.*)$/i, defaultTitle: 'Theorem' },
  { kind: 'law', re: /^(?:law|rule|नियम)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Law' },
  { kind: 'principle', re: /^(?:principle|सिद्धांत)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Principle' },
  { kind: 'derivation', re: /^(?:derivation|derive)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Derivation' },
  { kind: 'common-mistake', re: /^(?:common\s+mistake|mistake\s+alert|trap|avoid)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Common Mistake' },
  { kind: 'trick', re: /^(?:short\s+trick|trick|shortcut|tip|teacher'?s?\s+tip)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Short Trick' },
  { kind: 'exception', re: /^(?:exception|special\s+case)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Exception' },
  { kind: 'observation', re: /^(?:observation|key\s+point|remember|important(?:\s+point)?)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Important Point' },
  { kind: 'homework', re: /^(?:home\s*work|hw|dpp|assignment|practice\s+task)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Homework / Assignment' },
  { kind: 'example', re: /^(?:ex(?:ample)?\.?\s*\d*)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Example' },
  { kind: 'concept', re: /^(?:concept|topic|theory|summary)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Concept' },
  { kind: 'note', re: /^(?:note|n\.?b\.?|टिप्पणी)\s*[:.\-–]\s*(.*)$/i, defaultTitle: 'Note' }
];

const SUBJECT_KEYWORDS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: 'Physics', re: /\b(?:physics|kinematics|rotational\s+motion|torque|electrostatics|optics|gravitation|thermodynamics|magnetism|momentum)\b/i },
  { label: 'Chemistry', re: /\b(?:chemistry|chemical\s+bonding|enthalpy|molarity|stoichiometry|organic|inorganic|equilibrium|electrochemistry)\b/i },
  { label: 'Mathematics', re: /\b(?:mathematics|maths?|calculus|derivative|integral|matrix|determinant|parabola|probability|trigonometry|vectors?)\b/i },
  { label: 'Biology', re: /\b(?:biology|botany|zoology|mitosis|genetics|cell\s+cycle|photosynthesis|respiration|cardiac|ecology)\b/i }
];

function slugify(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

function normalizeQuestionKey(raw: string): string {
  const m = raw.match(/\d+/);
  return m ? m[0].replace(/^0+/, '') || '0' : slugify(raw);
}

/** Splits inline packed MCQ options e.g. "A) 10 N  B) 20 N  C) 30 N  D) 40 N". */
export function splitInlineOptions(line: string): ExtractedOption[] {
  const trimmed = line.trim();
  if (!trimmed) return [];

  // Single standalone option line: "(A) foo", "A) foo", "A. foo", "a) foo"
  const single = trimmed.match(/^(?:\(([A-Da-d])\)|([A-Da-d])[.)])\s+(.+)$/);
  if (single) {
    const key = (single[1] ?? single[2] ?? '').toUpperCase();
    const rest = (single[3] ?? '').trim();
    // Check if more options are packed onto the same line
    const packedCheck = /(?:^|\s{2,}|\s)(?:\(([A-Da-d])\)|([A-Da-d])[.)])\s+/g;
    const matches = [...trimmed.matchAll(packedCheck)].filter((m) => {
      const k = (m[1] ?? m[2] ?? '').toUpperCase();
      return ['A', 'B', 'C', 'D'].includes(k);
    });
    if (matches.length >= 2) {
      const out: ExtractedOption[] = [];
      for (let i = 0; i < matches.length; i++) {
        const m = matches[i]!;
        const start = m.index! + m[0].length;
        const end = i + 1 < matches.length ? matches[i + 1]!.index! : trimmed.length;
        const optKey = (m[1] ?? m[2] ?? '').toUpperCase();
        const optText = trimmed.slice(start, end).trim();
        if (optText) out.push({ key: optKey, text: optText });
      }
      if (out.length >= 2) return out;
    }
    return [{ key, text: rest }];
  }

  return [];
}

/** Removes inline answer/solution tails accidentally attached to question stem or option text. */
export function stripAnswerLeakage(stem: string, options: ExtractedOption[]): {
  stem: string;
  options: ExtractedOption[];
  leakedAnswer: string | null;
  leakedExplanation: string | null;
} {
  let leakedAnswer: string | null = null;
  let leakedExplanation: string | null = null;

  const scrub = (raw: string): string => {
    let text = raw;
    const solIdx = text.search(/\b(?:Sol(?:ution|n)?|Explanation)\s*[:.-]/i);
    if (solIdx >= 0) {
      const tail = text.slice(solIdx).replace(/^(?:Sol(?:ution|n)?|Explanation)\s*[:.-]\s*/i, '').trim();
      if (tail && !leakedExplanation) leakedExplanation = tail;
      text = text.slice(0, solIdx).trim();
    }
    const ansIdx = text.search(/\b(?:Correct\s+(?:Answer|Option)|Ans(?:wer)?)\s*[:.\-=]/i);
    if (ansIdx >= 0) {
      const tail = text.slice(ansIdx).replace(/^(?:Correct\s+(?:Answer|Option)|Ans(?:wer)?)\s*[:.\-=]\s*/i, '').trim();
      if (tail && !leakedAnswer) leakedAnswer = tail;
      text = text.slice(0, ansIdx).trim();
    }
    return text.trim();
  };

  const cleanStem = scrub(stem);
  const cleanOptions = options.map((o) => ({ key: o.key, text: scrub(o.text) }));
  return { stem: cleanStem, options: cleanOptions, leakedAnswer, leakedExplanation };
}

/** Parses Answer Key entries from lines such as "1. (B)  2. C  3: 42" or "Q1 - A, C". */
export function parseAnswerKeyEntries(text: string): Map<string, string> {
  const map = new Map<string, string>();
  const entryRe = /(?:^|\s{2,}|;\s*|\|\s*)(?:Q\.?\s*)?(\d{1,3})\s*(?:[:.\-=→>]+|\s)\s*\(?([A-Da-d](?:\s*,\s*[A-Da-d])*|True|False|[-+]?\d+(?:\.\d+)?)\)?(?=\s{2,}|;|\||$)/gi;
  let m: RegExpExecArray | null = null;
  while ((m = entryRe.exec(text)) !== null) {
    const numKey = normalizeQuestionKey(m[1]!);
    const val = (m[2] ?? '').replace(/\s+/g, '').toUpperCase();
    if (val) map.set(numKey, val);
  }
  return map;
}

/** Conservative question type inference based on stem, options, and answer shape. */
export function inferQuestionType(
  stem: string,
  options: ExtractedOption[],
  answer: string | null
): { type: ExtractedQuestionType; confident: boolean; reason?: string } {
  const low = stem.toLowerCase();
  const ansClean = (answer ?? '').trim();

  if (/\bassertion\b/i.test(stem) && /\breason\b/i.test(stem)) {
    return { type: 'assertion-reason', confident: true };
  }
  if (/\b(?:match\s+the\s+(?:following|column|list)|column\s*[-–]?\s*i\b.*column\s*[-–]?\s*ii\b|matrix\s+match)/i.test(low)) {
    return { type: 'match-matrix', confident: true };
  }
  if (/\bcase\s*study\b/.test(low)) {
    return { type: 'case-study', confident: true };
  }
  if (/\b(?:read\s+the\s+passage|paragraph|comprehension)\b/.test(low)) {
    return { type: 'paragraph', confident: true };
  }
  if (/_{3,}|\bfill\s+in\s+the\s+blank/.test(low)) {
    return { type: 'fill-blank', confident: true };
  }
  if (/\btrue\s*\/\s*false\b|\bstate\s+true\s+or\s+false\b/i.test(low) || /^(?:true|false)$/i.test(ansClean)) {
    return { type: 'true-false', confident: true };
  }

  if (options.length >= 2) {
    if (/\b(?:one\s+or\s+more|more\s+than\s+one|select\s+all|multiple\s+correct)\b/i.test(low) || /^[A-D](?:,[A-D])+$/i.test(ansClean)) {
      return { type: 'multi-msq', confident: true };
    }
    return { type: 'single-mcq', confident: true };
  }

  if (/\b(?:shown\s+in\s+(?:the\s+)?fig|figure|diagram|circuit\s+shown|graph\s+below)\b/i.test(low)) {
    return { type: 'diagram-based', confident: options.length === 0 };
  }

  if (/^[-+]?\d+$/.test(ansClean) || /\bnearest\s+integer\b|\binteger\s+type\b/i.test(low)) {
    return { type: 'integer', confident: true };
  }
  if (/^[-+]?\d+\.\d+$/.test(ansClean)) {
    return { type: 'decimal', confident: true };
  }
  if (/\b(?:find|calculate|evaluate|compute|determine)\b/i.test(low) && options.length === 0) {
    return { type: 'numerical', confident: Boolean(ansClean), reason: ansClean ? undefined : 'No options or answer found — confirm numerical vs subjective.' };
  }
  if (/\b(?:prove|derive|explain\s+in\s+detail|discuss|state\s+and\s+prove)\b/i.test(low)) {
    return { type: 'long-subjective', confident: true };
  }
  if (/\b(?:define|state|explain|why|what\s+is|differentiate)\b/i.test(low)) {
    return { type: 'short-subjective', confident: true };
  }

  return { type: 'unknown', confident: false, reason: 'Ambiguous question type — please confirm in Review Inbox.' };
}

/** Detects subject, chapter, topic, and lecture number conservatively from user tags, filename & headings. */
export function detectLectureMetadata(
  doc: Pick<DocumentRecord, 'filename' | 'subject' | 'chapter' | 'lecture_label' | 'source_institution'>,
  pages: DocumentPageOcrRecord[]
): DetectedLectureMetadata {
  const hints = detectDocumentHintsFromFilename(doc.filename);
  const frontText = pages
    .slice(0, 2)
    .map((p) => p.correctedText ?? p.rawText)
    .join('\n');
  const firstLines = frontText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 12);

  let subject = doc.subject ?? hints.subject;
  let chapter = doc.chapter ?? hints.chapter;
  let topic: string | null = null;
  let lectureLabel = doc.lecture_label ?? hints.lectureLabel;
  const sourceInstitution = doc.source_institution ?? null;
  const reasons: string[] = [];

  for (const line of firstLines) {
    if (!subject) {
      const sm = line.match(/^Subject\s*[:-]\s*(.+)$/i);
      if (sm?.[1]) {
        subject = sm[1].trim();
        reasons.push('Subject detected from heading label.');
      }
    }
    if (!chapter) {
      const cm = line.match(/^Chapter\s*[:-]\s*(.+)$/i);
      if (cm?.[1]) {
        chapter = cm[1].trim();
        reasons.push('Chapter detected from heading label.');
      }
    }
    if (!topic) {
      const tm = line.match(/^Topic\s*[:-]\s*(.+)$/i);
      if (tm?.[1]) topic = tm[1].trim();
    }
    if (!lectureLabel) {
      const lm = line.match(/\b(?:lecture|lec|l)\s*[-#:]?\s*0*(\d{1,3})\b/i);
      if (lm?.[1]) {
        lectureLabel = `Lecture ${lm[1].padStart(2, '0')}`;
        reasons.push('Lecture number detected from page text.');
      }
    }
  }

  if (!subject) {
    for (const sk of SUBJECT_KEYWORDS) {
      if (sk.re.test(frontText)) {
        subject = sk.label;
        reasons.push(`Subject inferred from terminology (${sk.label}).`);
        break;
      }
    }
  }

  if (!chapter && firstLines.length > 0) {
    const candidate = firstLines[0]!
      .replace(/\b(?:lecture|lec|l)\s*[-#:]?\s*\d{1,3}\b/gi, '')
      .replace(/\b(?:class\s*\d{1,2}|notes?|physics|chemistry|mathematics|biology)\b/gi, '')
      .replace(/[|:–—-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (candidate.length >= 4 && candidate.length <= 72 && !QUESTION_START_RE.test(candidate)) {
      chapter = candidate;
      reasons.push('Chapter suggested from first heading line — verify if needed.');
    }
  }

  const hits = [Boolean(subject), Boolean(chapter), Boolean(lectureLabel)].filter(Boolean).length;
  const confidence = Number((hits === 3 ? 0.9 : hits === 2 ? 0.7 : hits === 1 ? 0.45 : 0.15).toFixed(2));
  const needsReview = !chapter || !lectureLabel;
  if (!chapter) reasons.push('Chapter could not be determined confidently.');
  if (!lectureLabel) reasons.push('Lecture number not detected — add manually for clean lecture numbering.');

  return { subject, chapter, topic, lectureLabel, sourceInstitution, confidence, needsReview, reasons };
}

function buildPositionedLines(pages: DocumentPageOcrRecord[]): PositionedLine[] {
  const ordered = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
  const out: PositionedLine[] = [];

  for (const page of ordered) {
    const fullText = (page.correctedText ?? page.rawText ?? '').trim();
    if (!fullText) continue;

    // Prefer corrected text line split if user edited the page text; otherwise use region bboxes
    const useRegions = !page.correctedText && page.regions.length > 0 && page.regions.some((r) => r.text.trim());
    if (useRegions) {
      for (const r of page.regions) {
        const line = r.text.trim();
        if (!line || NOISE_FOOTER_RE.test(line)) continue;
        out.push({ text: line, pageNumber: page.pageNumber, bbox: r.bbox });
      }
    } else {
      for (const raw of fullText.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || NOISE_FOOTER_RE.test(line)) continue;
        out.push({ text: line, pageNumber: page.pageNumber, bbox: null });
      }
    }
  }
  return out;
}

function addUniquePage(list: number[], pageNum: number): void {
  if (!list.includes(pageNum)) list.push(pageNum);
}

function addUniqueBBox(list: SourceBBoxRef[], pageNumber: number, bbox: NormalizedBBox | null): void {
  if (!bbox) return;
  if (list.length < 12) list.push({ pageNumber, bbox });
}

interface DraftQuestion {
  questionNumber: string;
  questionOrder: number;
  stemLines: string[];
  options: ExtractedOption[];
  answer: string | null;
  explanationLines: string[];
  answerStatus: ExtractedAnswerStatus;
  answerSourcePages: number[];
  sourcePages: number[];
  bboxes: SourceBBoxRef[];
}

interface DraftTheory {
  kind: TheoryBlockKind;
  title: string;
  lines: string[];
  sourcePages: number[];
  bboxes: SourceBBoxRef[];
}

/**
 * Pure deterministic M3 Document Intelligence extractor.
 * Consumes M2 DocumentPageOcrRecords and produces structured, source-linked
 * questions (with separated answers/explanations), theory, formulas & review items.
 */
export function extractDocumentIntelligence(
  doc: Pick<DocumentRecord, 'id' | 'workspace_id' | 'filename' | 'subject' | 'chapter' | 'lecture_label' | 'source_institution'>,
  pages: DocumentPageOcrRecord[]
): DocumentIntelligenceOutput {
  const metadata = detectLectureMetadata(doc, pages);
  const lines = buildPositionedLines(pages);
  const nowIso = new Date().toISOString();
  const lecSlug = slugify(metadata.lectureLabel ?? 'lec-unknown');

  const draftQuestions: DraftQuestion[] = [];
  const draftTheory: DraftTheory[] = [];
  const answerKey = new Map<string, { answer: string; pageNumber: number }>();

  let mode: 'idle' | 'question' | 'solution' | 'theory' | 'answer-key' = 'idle';
  let curQ: DraftQuestion | null = null;
  let curT: DraftTheory | null = null;

  const flushQuestion = () => {
    if (curQ && (curQ.stemLines.length > 0 || curQ.options.length > 0)) {
      draftQuestions.push(curQ);
    }
    curQ = null;
  };
  const flushTheory = () => {
    if (curT && curT.lines.length > 0) {
      draftTheory.push(curT);
    }
    curT = null;
  };

  for (const item of lines) {
    const t = item.text;

    // 1. Answer Key section header
    if (ANSWER_KEY_HEADER_RE.test(t)) {
      flushQuestion();
      flushTheory();
      mode = 'answer-key';
      continue;
    }

    // 2. Inside Answer Key section (also allow exiting on a clear Theory or Question heading with options/long text)
    if (mode === 'answer-key') {
      const entries = parseAnswerKeyEntries(t);
      if (entries.size > 0) {
        for (const [k, v] of entries.entries()) {
          if (!answerKey.has(k)) answerKey.set(k, { answer: v, pageNumber: item.pageNumber });
        }
        continue;
      }
      // Fall through if this line is clearly a new question or theory header
      if (!QUESTION_START_RE.test(t) && !THEORY_PATTERNS.some((p) => p.re.test(t))) {
        continue;
      }
    }

    // 3. New question start marker
    const qMatch = t.match(QUESTION_START_RE);
    if (qMatch) {
      // Avoid misclassifying "1. Law of inertia" inside a theory block unless it's explicitly Q/Question/Pr.
      const explicitQ = Boolean(qMatch[1]);
      const rest = (qMatch[3] ?? '').trim();
      const rawNum = qMatch[1] ?? qMatch[2] ?? String(draftQuestions.length + 1);
      const qLabel = explicitQ ? `Q${rawNum.replace(/\s+/g, '')}` : `Q${rawNum}`;

      if (explicitQ || rest.includes('?') || /\b(find|calculate|which|evaluate|what|prove|derive|state|choose|select)\b/i.test(rest) || mode !== 'theory') {
        flushQuestion();
        flushTheory();
        curQ = {
          questionNumber: qLabel,
          questionOrder: draftQuestions.length + 1,
          stemLines: rest ? [rest] : [],
          options: [],
          answer: null,
          explanationLines: [],
          answerStatus: 'unavailable',
          answerSourcePages: [],
          sourcePages: [item.pageNumber],
          bboxes: []
        };
        addUniqueBBox(curQ.bboxes, item.pageNumber, item.bbox);
        mode = 'question';
        continue;
      }
    }

    // 4. Answer line attached to active question (or right after a solution)
    const ansMatch = t.match(ANSWER_LINE_RE);
    if (ansMatch && curQ) {
      curQ.answer = ansMatch[1]!.replace(/^\(([A-Da-d])\)$/, '$1').trim();
      curQ.answerStatus = 'teacher-provided';
      addUniquePage(curQ.answerSourcePages, item.pageNumber);
      addUniquePage(curQ.sourcePages, item.pageNumber);
      addUniqueBBox(curQ.bboxes, item.pageNumber, item.bbox);
      continue;
    }

    // 5. Solution / Explanation start attached to active question
    const solMatch = t.match(SOLUTION_LINE_RE);
    if (solMatch && curQ) {
      mode = 'solution';
      const body = (solMatch[1] ?? '').trim();
      if (body) curQ.explanationLines.push(body);
      addUniquePage(curQ.answerSourcePages, item.pageNumber);
      addUniquePage(curQ.sourcePages, item.pageNumber);
      addUniqueBBox(curQ.bboxes, item.pageNumber, item.bbox);
      continue;
    }

    // 6. Options while inside a question
    if (mode === 'question' && curQ) {
      const opts = splitInlineOptions(t);
      if (opts.length > 0) {
        for (const opt of opts) {
          if (!curQ.options.some((o) => o.key === opt.key)) curQ.options.push(opt);
        }
        addUniquePage(curQ.sourcePages, item.pageNumber);
        addUniqueBBox(curQ.bboxes, item.pageNumber, item.bbox);
        continue;
      }
    }

    // 7. Theory block start marker
    let matchedTheory: { kind: TheoryBlockKind; title: string; body: string } | null = null;
    for (const pat of THEORY_PATTERNS) {
      const m = t.match(pat.re);
      if (m) {
        matchedTheory = {
          kind: pat.kind,
          title: pat.defaultTitle,
          body: (m[1] ?? '').trim()
        };
        break;
      }
    }
    if (matchedTheory) {
      flushQuestion();
      flushTheory();
      curT = {
        kind: matchedTheory.kind,
        title: matchedTheory.title,
        lines: matchedTheory.body ? [matchedTheory.body] : [],
        sourcePages: [item.pageNumber],
        bboxes: []
      };
      addUniqueBBox(curT.bboxes, item.pageNumber, item.bbox);
      mode = 'theory';
      continue;
    }

    // 8. Continuation lines (seamlessly handles multi-page questions, options, solutions, and theory!)
    if (mode === 'solution' && curQ) {
      curQ.explanationLines.push(t);
      addUniquePage(curQ.answerSourcePages, item.pageNumber);
      addUniquePage(curQ.sourcePages, item.pageNumber);
      addUniqueBBox(curQ.bboxes, item.pageNumber, item.bbox);
      continue;
    }
    if (mode === 'question' && curQ) {
      curQ.stemLines.push(t);
      addUniquePage(curQ.sourcePages, item.pageNumber);
      addUniqueBBox(curQ.bboxes, item.pageNumber, item.bbox);
      continue;
    }
    if (mode === 'theory' && curT) {
      // Short standalone equation lines inside lecture notes also emit a dedicated formula entry for M6.
      if (t.length <= 64 && !t.endsWith('.') && /[=∫∑√]/.test(t) && detectMathExpressions(t).length > 0) {
        flushTheory();
        draftTheory.push({
          kind: 'formula',
          title: 'Formula',
          lines: [t],
          sourcePages: [item.pageNumber],
          bboxes: item.bbox ? [{ pageNumber: item.pageNumber, bbox: item.bbox }] : []
        });
        mode = 'idle';
        continue;
      }
      curT.lines.push(t);
      addUniquePage(curT.sourcePages, item.pageNumber);
      addUniqueBBox(curT.bboxes, item.pageNumber, item.bbox);
      continue;
    }

    // 9. Standalone idle line: check if it's a mathematical formula worth indexing
    const mathHits = detectMathExpressions(t);
    if (mathHits.length > 0 && t.length <= 160) {
      draftTheory.push({
        kind: 'formula',
        title: 'Formula',
        lines: [t],
        sourcePages: [item.pageNumber],
        bboxes: item.bbox ? [{ pageNumber: item.pageNumber, bbox: item.bbox }] : []
      });
    } else if (t.length >= 25 && !/^(?:subject|chapter|topic|lecture)\s*[:-]/i.test(t)) {
      // Unlabeled prose block preserved as concept/theory so nothing useful is dropped
      curT = {
        kind: 'concept',
        title: 'Notes',
        lines: [t],
        sourcePages: [item.pageNumber],
        bboxes: []
      };
      addUniqueBBox(curT.bboxes, item.pageNumber, item.bbox);
      mode = 'theory';
    }
  }

  flushQuestion();
  flushTheory();

  // Finalize questions with leakage scrubbing, answer-key matching, type inference & review flags
  const usedIds = new Map<string, number>();
  const questions: ExtractedQuestionRecord[] = [];
  const reviewItems: ReviewInboxItem[] = [];
  let answerKeyMatchedCount = 0;
  let multiPageQuestionsCount = 0;

  if (metadata.needsReview) {
    reviewItems.push({
      id: `rev-meta-${doc.id}`,
      documentId: doc.id,
      workspaceId: doc.workspace_id,
      itemKind: 'metadata',
      itemId: doc.id,
      title: `Verify metadata for ${doc.filename}`,
      reason: metadata.reasons.join(' '),
      sourcePages: pages[0] ? [pages[0].pageNumber] : [],
      severity: 'medium',
      resolved: false,
      createdAt: nowIso
    });
  }

  for (const dq of draftQuestions) {
    const rawStem = dq.stemLines.join('\n').trim();
    const scrubbed = stripAnswerLeakage(rawStem, dq.options);

    let answer = dq.answer ?? scrubbed.leakedAnswer;
    let explanation = dq.explanationLines.join('\n').trim() || scrubbed.leakedExplanation || null;
    let answerStatus: ExtractedAnswerStatus = answer ? 'teacher-provided' : 'unavailable';
    const answerSourcePages = [...dq.answerSourcePages];

    // If teacher left answer inside explanation line ("... = 20 N. Hence option B") keep answer blank rather than guessing;
    // match explicit Answer Key on later pages when available.
    if (!answer) {
      const qKey = normalizeQuestionKey(dq.questionNumber);
      const fromKey = answerKey.get(qKey);
      if (fromKey) {
        answer = fromKey.answer;
        answerStatus = 'answer-key';
        addUniquePage(answerSourcePages, fromKey.pageNumber);
        answerKeyMatchedCount++;
      }
    }

    const typeInfo = inferQuestionType(scrubbed.stem, scrubbed.options, answer);
    const isMultiPage = dq.sourcePages.length > 1;
    if (isMultiPage) multiPageQuestionsCount++;

    const reviewReasons: string[] = [];
    if (!answer) reviewReasons.push('Answer unavailable in document — awaiting answer key or verification.');
    if (!typeInfo.confident && typeInfo.reason) reviewReasons.push(typeInfo.reason);
    if (scrubbed.stem.length < 10) reviewReasons.push('Short/incomplete question stem — verify OCR text.');
    const minPageConf = Math.min(
      ...dq.sourcePages.map((pn) => pages.find((p) => p.pageNumber === pn)?.confidence ?? 0.5)
    );
    if (minPageConf < 0.6) reviewReasons.push(`Source page OCR confidence is low (${Math.round(minPageConf * 100)}%).`);

    let confidence = minPageConf;
    if (!answer) confidence -= 0.1;
    if (!typeInfo.confident) confidence -= 0.15;
    if (scrubbed.stem.length < 10) confidence -= 0.25;
    confidence = Number(Math.max(0.1, Math.min(0.99, confidence)).toFixed(2));

    const needsReview = reviewReasons.length > 0;

    // Source-aware stable unique ID (Lecture 01 Q1 != Lecture 02 Q1)
    const baseId = `${doc.id}:${lecSlug}:${slugify(dq.questionNumber)}`;
    const seenCount = (usedIds.get(baseId) ?? 0) + 1;
    usedIds.set(baseId, seenCount);
    const id = seenCount === 1 ? baseId : `${baseId}-${seenCount}`;

    if (explanation && explanation.trim() === '') explanation = null;

    const qRec: ExtractedQuestionRecord = {
      id,
      documentId: doc.id,
      workspaceId: doc.workspace_id,
      filename: doc.filename,
      subject: metadata.subject,
      chapter: metadata.chapter,
      topic: metadata.topic,
      lectureLabel: metadata.lectureLabel,
      sourceInstitution: metadata.sourceInstitution,
      questionNumber: dq.questionNumber,
      questionOrder: dq.questionOrder,
      questionType: typeInfo.type,
      stem: scrubbed.stem,
      options: scrubbed.options,
      answer: answer ? answer.trim() : null,
      explanation,
      answerStatus,
      answerSourcePages: answerSourcePages.sort((a, b) => a - b),
      sourcePages: [...dq.sourcePages].sort((a, b) => a - b),
      isMultiPage,
      bboxes: dq.bboxes,
      confidence,
      needsReview,
      reviewReasons,
      extractionMethod: 'deterministic-layout-v1',
      verifiedByUser: false,
      userCorrected: false,
      updatedAt: nowIso
    };
    questions.push(qRec);

    if (needsReview) {
      reviewItems.push({
        id: `rev-q-${id}`,
        documentId: doc.id,
        workspaceId: doc.workspace_id,
        itemKind: 'question',
        itemId: id,
        title: `${metadata.lectureLabel ? `${metadata.lectureLabel} · ` : ''}${dq.questionNumber}`,
        reason: reviewReasons.join(' '),
        sourcePages: qRec.sourcePages,
        severity: !typeInfo.confident || scrubbed.stem.length < 10 ? 'high' : 'medium',
        resolved: false,
        createdAt: nowIso
      });
    }
  }

  // Finalize theory & formulas
  let formulasCount = 0;
  const theory: ExtractedTheoryRecord[] = draftTheory.map((dt, idx) => {
    const content = dt.lines.join('\n').trim();
    const formulas = dt.kind === 'formula' ? [content] : detectMathExpressions(content);
    formulasCount += formulas.length;
    const minPageConf = Math.min(
      ...dt.sourcePages.map((pn) => pages.find((p) => p.pageNumber === pn)?.confidence ?? 0.5)
    );
    const needsReview = minPageConf < 0.6;
    const id = `${doc.id}:${lecSlug}:th-${idx + 1}`;
    const rec: ExtractedTheoryRecord = {
      id,
      documentId: doc.id,
      workspaceId: doc.workspace_id,
      filename: doc.filename,
      subject: metadata.subject,
      chapter: metadata.chapter,
      topic: metadata.topic,
      lectureLabel: metadata.lectureLabel,
      kind: dt.kind,
      title: dt.title,
      content,
      formulas,
      sourcePages: [...dt.sourcePages].sort((a, b) => a - b),
      bboxes: dt.bboxes,
      confidence: Number(Math.max(0.1, Math.min(0.99, minPageConf)).toFixed(2)),
      needsReview,
      reviewReasons: needsReview ? [`Source page OCR confidence is low (${Math.round(minPageConf * 100)}%).`] : [],
      extractionMethod: 'deterministic-layout-v1',
      verifiedByUser: false,
      updatedAt: nowIso
    };
    if (needsReview) {
      reviewItems.push({
        id: `rev-t-${id}`,
        documentId: doc.id,
        workspaceId: doc.workspace_id,
        itemKind: 'theory',
        itemId: id,
        title: `${dt.title} (P${rec.sourcePages.join(', ')})`,
        reason: rec.reviewReasons.join(' '),
        sourcePages: rec.sourcePages,
        severity: 'low',
        resolved: false,
        createdAt: nowIso
      });
    }
    return rec;
  });

  const answersFoundCount = questions.filter((q) => q.answer !== null).length;

  const summary: DocumentExtractionSummary = {
    documentId: doc.id,
    filename: doc.filename,
    metadata,
    pagesAnalyzed: pages.length,
    questionsCount: questions.length,
    answersFoundCount,
    answersMissingCount: questions.length - answersFoundCount,
    answerKeyMatchedCount,
    multiPageQuestionsCount,
    theoryCount: theory.length,
    formulasCount,
    reviewCount: reviewItems.length,
    extractedAt: nowIso
  };

  return { summary, questions, theory, reviewItems };
}

/**
 * Runs M3 Document Intelligence inside a persisted processing_job and saves
 * results scoped strictly to this document — preserving verified/user-corrected
 * entries and never touching other lectures.
 */
export async function runAndPersistDocumentIntelligence(
  adapter: DatabaseAdapter,
  doc: DocumentRecord,
  pages: DocumentPageOcrRecord[]
): Promise<DocumentIntelligenceOutput> {
  const ts = nowMs();
  const job = await adapter.upsertProcessingJob({
    id: generateId(),
    workspace_id: doc.workspace_id,
    document_id: doc.id,
    job_type: 'extract',
    label: `Analyze ${doc.filename}`,
    status: 'running',
    progress_pct: 20,
    processed_units: 0,
    total_units: pages.length,
    checkpoint_json: JSON.stringify({ stage: 'parsing' }),
    error_message: null,
    attempts: 1,
    max_retries: 2,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    device_id: adapter.deviceId
  });

  try {
    const out = extractDocumentIntelligence(doc, pages);

    // Preserve user-verified/corrected questions for this doc on re-run
    const existingQRows = await adapter.listEntities(EXTRACTED_QUESTIONS_COLLECTION, doc.workspace_id);
    const verifiedQMap = new Map<string, ExtractedQuestionRecord>();
    for (const r of existingQRows) {
      try {
        const parsed = JSON.parse(r.data_json) as ExtractedQuestionRecord;
        if (parsed.documentId === doc.id) {
          if (parsed.verifiedByUser || parsed.userCorrected) verifiedQMap.set(parsed.id, parsed);
          else await adapter.deleteEntity(EXTRACTED_QUESTIONS_COLLECTION, r.id);
        }
      } catch {
        // Ignore malformed record.
      }
    }

    for (const q of out.questions) {
      const kept = verifiedQMap.get(q.id);
      await adapter.upsertEntity(
        EXTRACTED_QUESTIONS_COLLECTION,
        q.id,
        JSON.stringify(kept ?? q),
        doc.workspace_id
      );
    }

    // Preserve verified theory records for this doc on re-run
    const existingTRows = await adapter.listEntities(EXTRACTED_THEORY_COLLECTION, doc.workspace_id);
    const verifiedTMap = new Map<string, ExtractedTheoryRecord>();
    for (const r of existingTRows) {
      try {
        const parsed = JSON.parse(r.data_json) as ExtractedTheoryRecord;
        if (parsed.documentId === doc.id) {
          if (parsed.verifiedByUser) verifiedTMap.set(parsed.id, parsed);
          else await adapter.deleteEntity(EXTRACTED_THEORY_COLLECTION, r.id);
        }
      } catch {
        // Ignore malformed record.
      }
    }

    for (const t of out.theory) {
      const kept = verifiedTMap.get(t.id);
      await adapter.upsertEntity(
        EXTRACTED_THEORY_COLLECTION,
        t.id,
        JSON.stringify(kept ?? t),
        doc.workspace_id
      );
    }

    // Replace unresolved review items for this document
    const existingRevRows = await adapter.listEntities(REVIEW_INBOX_COLLECTION, doc.workspace_id);
    for (const r of existingRevRows) {
      try {
        const parsed = JSON.parse(r.data_json) as ReviewInboxItem;
        if (parsed.documentId === doc.id && !parsed.resolved) {
          await adapter.deleteEntity(REVIEW_INBOX_COLLECTION, r.id);
        }
      } catch {
        // Ignore malformed record.
      }
    }
    for (const rev of out.reviewItems) {
      await adapter.upsertEntity(REVIEW_INBOX_COLLECTION, rev.id, JSON.stringify(rev), doc.workspace_id);
    }

    await adapter.upsertEntity(
      EXTRACTIONS_COLLECTION,
      doc.id,
      JSON.stringify(out.summary),
      doc.workspace_id
    );

    await adapter.upsertProcessingJob({
      ...job,
      status: 'done',
      progress_pct: 100,
      processed_units: pages.length,
      checkpoint_json: JSON.stringify({
        stage: 'complete',
        questionsCount: out.summary.questionsCount,
        theoryCount: out.summary.theoryCount,
        reviewCount: out.summary.reviewCount
      }),
      updated_at: nowMs()
    });

    return out;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await adapter.upsertProcessingJob({
      ...job,
      status: 'failed',
      error_message: message,
      updated_at: nowMs()
    });
    throw err;
  }
}

export async function loadDocumentIntelligence(
  adapter: DatabaseAdapter,
  documentId: string,
  workspaceId: string
): Promise<DocumentIntelligenceOutput | null> {
  const [sumRows, qRows, tRows, rRows] = await Promise.all([
    adapter.listEntities(EXTRACTIONS_COLLECTION, workspaceId),
    adapter.listEntities(EXTRACTED_QUESTIONS_COLLECTION, workspaceId),
    adapter.listEntities(EXTRACTED_THEORY_COLLECTION, workspaceId),
    adapter.listEntities(REVIEW_INBOX_COLLECTION, workspaceId)
  ]);

  const sumRow = sumRows.find((r) => r.id === documentId);
  if (!sumRow) return null;

  const summary = JSON.parse(sumRow.data_json) as DocumentExtractionSummary;
  const questions: ExtractedQuestionRecord[] = [];
  for (const r of qRows) {
    try {
      const q = JSON.parse(r.data_json) as ExtractedQuestionRecord;
      if (q.documentId === documentId) questions.push(q);
    } catch {
      // Skip malformed row.
    }
  }
  questions.sort((a, b) => a.questionOrder - b.questionOrder);

  const theory: ExtractedTheoryRecord[] = [];
  for (const r of tRows) {
    try {
      const t = JSON.parse(r.data_json) as ExtractedTheoryRecord;
      if (t.documentId === documentId) theory.push(t);
    } catch {
      // Skip malformed row.
    }
  }

  const reviewItems: ReviewInboxItem[] = [];
  for (const r of rRows) {
    try {
      const rev = JSON.parse(r.data_json) as ReviewInboxItem;
      if (rev.documentId === documentId) reviewItems.push(rev);
    } catch {
      // Skip malformed row.
    }
  }

  return { summary, questions, theory, reviewItems };
}
