import { questionSchema, type ExamTemplate, type QuestionRecord } from './domains';

export type CrawlerPermMode =
  | 'disabled'
  | 'ask_every_time'
  | 'allow_once'
  | 'allow_selected'
  | 'always_allow_selected';

export type CrawlerScheduleKind = 'manual' | 'daily' | 'monthly' | 'custom';

export interface CrawlerSourceFlags {
  openLibraryBooks: boolean;
  openTriviaQuestions: boolean;
  officialLinks: boolean;
  customJsonUrl: boolean;
}

export interface CrawlerConfig {
  permMode: CrawlerPermMode;
  autoApproveSelected: boolean;
  allowDownloads: boolean;
  sources: CrawlerSourceFlags;
  customFeedUrl: string;
  maxQuestions: number; // capped at 100 per run
  maxBooks: number;     // capped at 30 per run
  maxDataMb: number;    // per-run data budget (MB)
  maxStorageMb: number; // local staged/crawler storage cap (MB)
  scheduleKind: CrawlerScheduleKind;
  dailyTimeHHMM: string; // e.g. "06:30"
  monthlyDay: number;    // 1..28
  customIntervalHours: number; // 1..720
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastSummary: string;
}

export const DEFAULT_CRAWLER_CONFIG: CrawlerConfig = {
  permMode: 'disabled',
  autoApproveSelected: false,
  allowDownloads: false,
  sources: {
    openLibraryBooks: true,
    openTriviaQuestions: true,
    officialLinks: true,
    customJsonUrl: false
  },
  customFeedUrl: '',
  maxQuestions: 100,
  maxBooks: 15,
  maxDataMb: 5,
  maxStorageMb: 25,
  scheduleKind: 'manual',
  dailyTimeHHMM: '07:00',
  monthlyDay: 1,
  customIntervalHours: 24,
  lastRunAt: null,
  nextRunAt: null,
  lastSummary: 'Crawler disabled by default (0 outbound requests).'
};

/** Strict URL protocol guard preventing javascript:/data:/malformed links. */
export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface StagedBookItem {
  id: string;
  title: string;
  author: string;
  year?: number;
  subject: string;
  examName: string;
  sourceUrl: string;
  license: string;
  category: 'book' | 'official-link';
  fetchedAt: string;
  approved: boolean;
}

export const OFFICIAL_EXAM_DIRECTORY: Array<{ match: string; title: string; url: string; license: string }> = [
  { match: 'jee main', title: 'NTA JEE Main Official Portal (Verify Bulletins)', url: 'https://jeemain.nta.nic.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'jee advanced', title: 'JEE Advanced Official Portal', url: 'https://jeeadv.ac.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'bitsat', title: 'BITS Pilani Admissions Portal', url: 'https://www.bitsadmission.com/', license: 'Official Public Portal (Link Only)' },
  { match: 'state engineering', title: 'State CET Cell / Admissions Reference', url: 'https://cetcell.mahacet.org/', license: 'Official Public Portal (Link Only)' },
  { match: 'polytechnic', title: 'AICTE Open Technical Education Resources', url: 'https://www.aicte-india.org/', license: 'Official Public Portal (Link Only)' },
  { match: 'neet ug', title: 'NTA NEET UG Official Portal', url: 'https://neet.nta.nic.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'neet pg', title: 'NBEMS Official NEET PG Portal', url: 'https://natboard.edu.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'cbse', title: 'NCERT Free Digital Textbooks Portal', url: 'https://ncert.nic.in/textbook.php', license: 'Official Public Portal (Link Only)' },
  { match: 'icse', title: 'CISCE Official ICSE Syllabus Portal', url: 'https://cisce.org/', license: 'Official Public Portal (Link Only)' },
  { match: 'isc', title: 'CISCE Official ISC Syllabus Portal', url: 'https://cisce.org/', license: 'Official Public Portal (Link Only)' },
  { match: 'state board', title: 'NCERT / DIKSHA Open School Portal', url: 'https://diksha.gov.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'ioqm', title: 'HBCSE Mathematical Olympiad Portal', url: 'https://olympiads.hbcse.tifr.res.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'gate', title: 'NPTEL Open Engineering Lectures', url: 'https://nptel.ac.in/', license: 'CC-BY-SA / Official Portal (Link Only)' },
  { match: 'upsc', title: 'UPSC Official Notifications & Syllabus', url: 'https://upsc.gov.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'cds', title: 'UPSC CDS Official Notifications', url: 'https://upsc.gov.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'nda', title: 'UPSC NDA Official Notifications', url: 'https://upsc.gov.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'ssc', title: 'SSC Official Notices', url: 'https://ssc.gov.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'ibps', title: 'IBPS Official Recruitment Portal', url: 'https://www.ibps.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'rrb', title: 'Indian Railways RRB Official Portal', url: 'https://www.rrbcdg.gov.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'psc', title: 'State PSC / Digital India Portal Reference', url: 'https://www.india.gov.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'ctet', title: 'CBSE CTET Official Portal', url: 'https://ctet.nic.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'cuet', title: 'NTA CUET Official Portal', url: 'https://cuet.nta.nic.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'ugc net', title: 'NTA UGC NET Official Portal', url: 'https://ugcnet.nta.ac.in/', license: 'Official Public Portal (Link Only)' },
  { match: 'all', title: 'OpenStax Free Peer-Reviewed Textbooks', url: 'https://openstax.org/subjects', license: 'CC-BY-4.0 (Link Only)' }
];

/** Deterministic next-run timestamp for daily, monthly, or custom-hour schedules. */
export function computeNextCrawlAt(cfg: Pick<CrawlerConfig, 'scheduleKind' | 'dailyTimeHHMM' | 'monthlyDay' | 'customIntervalHours'>, fromMs = Date.now()): string | null {
  if (cfg.scheduleKind === 'manual') return null;

  if (cfg.scheduleKind === 'custom') {
    const hrs = Math.max(1, Math.min(720, Math.round(cfg.customIntervalHours || 24)));
    return new Date(fromMs + hrs * 3_600_000).toISOString();
  }

  const [hhRaw, mmRaw] = cfg.dailyTimeHHMM.split(':').map(Number);
  const hh = Number.isFinite(hhRaw) ? Math.max(0, Math.min(23, hhRaw!)) : 7;
  const mm = Number.isFinite(mmRaw) ? Math.max(0, Math.min(59, mmRaw!)) : 0;
  const base = new Date(fromMs);

  if (cfg.scheduleKind === 'daily') {
    const next = new Date(base.getTime());
    next.setHours(hh, mm, 0, 0);
    if (next.getTime() <= fromMs) next.setDate(next.getDate() + 1);
    return next.toISOString();
  }

  // Monthly (clamped 1..28 so Feb never overflows)
  const day = Math.max(1, Math.min(28, Math.round(cfg.monthlyDay || 1)));
  const next = new Date(base.getFullYear(), base.getMonth(), day, hh, mm, 0, 0);
  if (next.getTime() <= fromMs) {
    next.setMonth(next.getMonth() + 1);
  }
  return next.toISOString();
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&deg;/g, '°')
    .replace(/&pi;/g, 'π');
}

export function mapOpenLibraryToBooks(
  json: unknown,
  exam: ExamTemplate,
  limit = 15
): StagedBookItem[] {
  const docs = (json as { docs?: Array<{ key?: string; title?: string; author_name?: string[]; first_publish_year?: number }> })?.docs;
  if (!Array.isArray(docs)) return [];
  const fetchedAt = new Date().toISOString();
  const seen = new Set<string>();
  const out: StagedBookItem[] = [];

  for (const doc of docs) {
    const title = (doc.title ?? '').trim();
    const key = (doc.key ?? '').trim();
    if (!title || !key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `ol-${key.replace(/[^a-z0-9]/gi, '_')}`,
      title,
      author: doc.author_name?.[0] ?? 'Various / Unspecified',
      year: doc.first_publish_year,
      subject: exam.subjects[0]?.title ?? 'General',
      examName: exam.name,
      sourceUrl: `https://openlibrary.org${key.startsWith('/') ? key : `/${key}`}`,
      license: 'Open Library Metadata (Verify Rights)',
      category: 'book',
      fetchedAt,
      approved: false
    });
    if (out.length >= Math.max(1, Math.min(30, limit))) break;
  }
  return out;
}

export function mapOpenTriviaToQuestions(
  json: unknown,
  exam: ExamTemplate
): QuestionRecord[] {
  const results = (json as { results?: Array<{ category?: string; type?: string; difficulty?: string; question?: string; correct_answer?: string; incorrect_answers?: string[] }> })?.results;
  if (!Array.isArray(results)) return [];
  const fetchedAt = new Date().toISOString();
  const out: QuestionRecord[] = [];

  results.forEach((r, idx) => {
    const stem = decodeHtmlEntities(r.question ?? '').trim();
    const correct = decodeHtmlEntities(r.correct_answer ?? '').trim();
    const wrong = (r.incorrect_answers ?? []).map((w) => decodeHtmlEntities(w).trim()).filter(Boolean);
    if (!stem || !correct) return;

    const isTf = r.type === 'boolean';
    const rawOptions = isTf ? ['True', 'False'] : [correct, ...wrong].sort();
    const letters = ['A', 'B', 'C', 'D', 'E'];
    const options = isTf ? rawOptions : rawOptions.map((o, i) => `${letters[i] ?? i + 1}: ${o}`);
    const correctAnswer = isTf
      ? correct
      : (letters[rawOptions.indexOf(correct)] ?? 'A');
    const diff = r.difficulty === 'easy' || r.difficulty === 'hard' ? r.difficulty : 'medium';
    const mappedSubject = decodeHtmlEntities(r.category ?? '').replace(/^Science:\s*/i, '').trim() || (exam.subjects[0]?.title ?? 'General');

    const candidate = questionSchema.safeParse({
      id: `otdb-${stem.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28)}-${idx}`,
      type: isTf ? 'true-false' : 'single-mcq',
      examId: exam.id,
      subject: mappedSubject,
      chapter: 'Open Trivia Practice',
      topic: mappedSubject,
      difficulty: diff,
      stem,
      options,
      correctAnswer,
      tolerance: 0,
      solution: `Reference answer: ${correct}. Source: Open Trivia DB (CC-BY-SA 4.0).`,
      tags: ['crawler', 'open-trivia', exam.id],
      marksPositive: exam.marking.correct,
      marksNegative: exam.marking.incorrect,
      expectedSeconds: 60,
      source: 'Open Trivia DB (CC-BY-SA 4.0 — NOT a PYQ)',
      license: 'CC-BY-SA-4.0',
      isPyq: false,
      createdAt: fetchedAt
    });
    if (candidate.success) out.push(candidate.data);
  });

  return out;
}

/** Strict non-executing parser for user-supplied CORS-enabled JSON question/book feeds. */
export function parseCustomFeedJson(
  json: unknown,
  feedUrl: string,
  exam: ExamTemplate,
  maxQuestions = 100
): { questions: QuestionRecord[]; books: StagedBookItem[]; errors: string[] } {
  const questions: QuestionRecord[] = [];
  const books: StagedBookItem[] = [];
  const errors: string[] = [];
  const fetchedAt = new Date().toISOString();

  const root = json as { questions?: unknown[]; books?: unknown[] } | unknown[];
  const rawQ = Array.isArray(root) ? root : (Array.isArray(root?.questions) ? root.questions : []);
  const rawB = Array.isArray(root) ? [] : (Array.isArray(root?.books) ? root.books : []);

  rawQ.slice(0, Math.max(1, Math.min(100, maxQuestions))).forEach((item, idx) => {
    const obj = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {};
    const parsed = questionSchema.safeParse({
      id: typeof obj.id === 'string' && obj.id ? obj.id : `feed-q-${idx}-${Date.now()}`,
      examId: exam.id,
      source: typeof obj.source === 'string' && obj.source ? obj.source : `User Feed: ${feedUrl}`,
      license: typeof obj.license === 'string' && obj.license ? obj.license : 'Verify License',
      isPyq: false,
      createdAt: fetchedAt,
      ...obj
    });
    if (parsed.success) questions.push(parsed.data);
    else errors.push(`Q#${idx + 1}: ${parsed.error.issues[0]?.message ?? 'invalid schema'}`);
  });

  rawB.slice(0, 30).forEach((item, idx) => {
    const obj = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {};
    const title = String(obj.title ?? '').trim();
    const sourceUrl = String(obj.sourceUrl ?? obj.url ?? '').trim();
    if (!title || !/^https?:\/\//i.test(sourceUrl)) {
      errors.push(`Book#${idx + 1}: requires title and https sourceUrl.`);
      return;
    }
    books.push({
      id: `feed-b-${idx}-${title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}`,
      title,
      author: String(obj.author ?? 'Unspecified'),
      subject: String(obj.subject ?? exam.subjects[0]?.title ?? 'General'),
      examName: exam.name,
      sourceUrl,
      license: String(obj.license ?? 'Verify License'),
      category: 'book',
      fetchedAt,
      approved: false
    });
  });

  return { questions, books, errors };
}

export function getOfficialLinksForExam(exam: ExamTemplate): StagedBookItem[] {
  const hay = exam.name.toLowerCase();
  const now = new Date().toISOString();
  return OFFICIAL_EXAM_DIRECTORY
    .filter((entry) => entry.match === 'all' || hay.includes(entry.match))
    .map((entry, idx) => ({
      id: `official-${exam.id}-${idx}`,
      title: entry.title,
      author: 'Official Authority',
      subject: exam.subjects[0]?.title ?? 'General',
      examName: exam.name,
      sourceUrl: entry.url,
      license: entry.license,
      category: 'official-link' as const,
      fetchedAt: now,
      approved: false
    }));
}

export interface CrawlRunResult {
  questions: QuestionRecord[];
  books: StagedBookItem[];
  log: string[];
  errors: string[];
  bytesFetched: number;
  aborted: boolean;
}

/**
 * Runs a permission-gated, rate-limited browser crawl strictly against legal public APIs
 * (Open Library metadata, Open Trivia DB CC-BY-SA MCQs, official portal links, optional user CORS feed).
 * NEVER issues a request when permMode === 'disabled'.
 */
export async function runExamCrawler(
  config: CrawlerConfig,
  exam: ExamTemplate,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<CrawlRunResult> {
  const log: string[] = [];
  const errors: string[] = [];
  const questions: QuestionRecord[] = [];
  const books: StagedBookItem[] = [];
  let bytesFetched = 0;
  let aborted = false;

  if (config.permMode === 'disabled') {
    errors.push('Crawler is disabled — zero network requests issued.');
    return { questions, books, log, errors, bytesFetched, aborted };
  }

  const maxBytes = Math.max(0.25, config.maxDataMb || 5) * 1024 * 1024;

  const safeFetchJson = async (url: string, label: string): Promise<unknown | null> => {
    if (signal?.aborted) {
      aborted = true;
      return null;
    }
    if (bytesFetched >= maxBytes) {
      errors.push(`${label} skipped — data usage cap (${config.maxDataMb || 5} MB) reached.`);
      return null;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const onParentAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onParentAbort, { once: true });
    try {
      const res = await fetchImpl(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      bytesFetched += text.length;
      if (bytesFetched > maxBytes) {
        errors.push(`${label} exceeded data cap (${config.maxDataMb || 5} MB) and was truncated.`);
        return null;
      }
      return JSON.parse(text) as unknown;
    } catch (err) {
      if (signal?.aborted) {
        aborted = true;
        errors.push(`${label} cancelled by user.`);
      } else {
        errors.push(`${label} failed (${err instanceof Error ? err.message : String(err)}). Check internet/CORS.`);
      }
      return null;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onParentAbort);
    }
  };

  if (config.sources.officialLinks) {
    const links = getOfficialLinksForExam(exam);
    books.push(...links);
    log.push(`Indexed ${links.length} official attributed reference links for ${exam.name} (0 scraping).`);
  }

  if (config.sources.openLibraryBooks && !aborted) {
    const query = encodeURIComponent(`${exam.name} ${exam.subjects[0]?.title ?? ''}`.trim());
    const data = await safeFetchJson(`https://openlibrary.org/search.json?q=${query}&limit=${Math.min(30, config.maxBooks)}`, 'Open Library Books');
    if (data) {
      const found = mapOpenLibraryToBooks(data, exam, config.maxBooks);
      books.push(...found);
      log.push(`Open Library returned ${found.length} book references for ${exam.name}.`);
    }
  }

  if (config.sources.openTriviaQuestions && !aborted) {
    const totalWant = Math.max(1, Math.min(100, Math.round(config.maxQuestions || 100)));
    const batch1 = Math.min(50, totalWant);
    const batch2 = Math.max(0, totalWant - batch1);
    const cat = exam.category === 'medical' || exam.category === 'engineering' || exam.category === 'school'
      ? '&category=17' // Science & Nature
      : '';

    const d1 = await safeFetchJson(`https://opentdb.com/api.php?amount=${batch1}${cat}`, 'Open Trivia DB (batch 1)');
    let batch1Count = 0;
    if (d1) {
      const q1 = mapOpenTriviaToQuestions(d1, exam);
      batch1Count = q1.length;
      questions.push(...q1);
      log.push(`Open Trivia DB batch 1: ${q1.length} CC-BY-SA questions.`);
    }
    // Skip wasted batch 2 call if batch 1 already came back short (rate limit or small pool).
    if (batch2 > 0 && batch1Count >= batch1 && !aborted) {
      await new Promise((r) => setTimeout(r, 1200));
      if (!signal?.aborted) {
        const d2 = await safeFetchJson(`https://opentdb.com/api.php?amount=${batch2}${cat}`, 'Open Trivia DB (batch 2)');
        if (d2) {
          const q2 = mapOpenTriviaToQuestions(d2, exam);
          questions.push(...q2);
          log.push(`Open Trivia DB batch 2: ${q2.length} CC-BY-SA questions.`);
        }
      } else {
        aborted = true;
      }
    }
  }

  if (config.sources.customJsonUrl && config.customFeedUrl.trim() && !aborted) {
    if (!/^https:\/\//i.test(config.customFeedUrl.trim())) {
      errors.push('Custom feed URL must use https://.');
    } else {
      const custom = await safeFetchJson(config.customFeedUrl.trim(), 'Custom JSON Feed');
      if (custom) {
        const parsed = parseCustomFeedJson(custom, config.customFeedUrl.trim(), exam, config.maxQuestions);
        questions.push(...parsed.questions);
        books.push(...parsed.books);
        errors.push(...parsed.errors);
        log.push(`Custom feed parsed ${parsed.questions.length} questions and ${parsed.books.length} books.`);
      }
    }
  }

  return { questions, books, log, errors, bytesFetched, aborted };
}
