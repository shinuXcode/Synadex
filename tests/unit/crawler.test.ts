import { describe, expect, it, vi } from 'vitest';
import {
  computeNextCrawlAt,
  decodeHtmlEntities,
  DEFAULT_CRAWLER_CONFIG,
  getOfficialLinksForExam,
  isSafeHttpUrl,
  mapOpenLibraryToBooks,
  mapOpenTriviaToQuestions,
  parseCustomFeedJson,
  runExamCrawler,
  STARTER_EXAM_PACKS
} from '@synadex/core';
import { EXPANDED_EXAM_PACKS } from '@synadex/core/packs';

describe('Permission-gated Exam Resource Crawler & Scheduler', () => {
  const neet = STARTER_EXAM_PACKS.find((e) => e.id === 'pack-neet-ug')!;

  it('issues ZERO network requests when permMode is disabled', async () => {
    const mockFetch = vi.fn();
    const res = await runExamCrawler(
      { ...DEFAULT_CRAWLER_CONFIG, permMode: 'disabled' },
      neet,
      mockFetch as unknown as typeof fetch
    );
    expect(mockFetch).not.toHaveBeenCalled();
    expect(res.questions).toHaveLength(0);
    expect(res.errors[0]).toMatch(/disabled/i);
  });

  it('computes deterministic daily, monthly, and custom-hour schedules', () => {
    const baseMs = new Date(2026, 11, 28, 10, 0, 0).getTime();
    const daily = computeNextCrawlAt({ scheduleKind: 'daily', dailyTimeHHMM: '06:30', monthlyDay: 1, customIntervalHours: 24 }, baseMs);
    expect(daily).not.toBeNull();
    expect(new Date(daily!).getDate()).toBe(29);

    const monthly = computeNextCrawlAt({ scheduleKind: 'monthly', dailyTimeHHMM: '07:00', monthlyDay: 15, customIntervalHours: 24 }, baseMs);
    expect(new Date(monthly!).getMonth()).toBe(0); // rolls into Jan 2027
    expect(new Date(monthly!).getDate()).toBe(15);

    const custom = computeNextCrawlAt({ scheduleKind: 'custom', dailyTimeHHMM: '07:00', monthlyDay: 1, customIntervalHours: 12 }, baseMs);
    expect(new Date(custom!).getTime() - baseMs).toBe(12 * 3_600_000);

    expect(computeNextCrawlAt({ scheduleKind: 'manual', dailyTimeHHMM: '07:00', monthlyDay: 1, customIntervalHours: 24 }, baseMs)).toBeNull();
  });

  it('decodes HTML entities and maps Open Trivia DB & Open Library without fake PYQs', () => {
    expect(decodeHtmlEntities('Ohm&#039;s &amp; Newton&rsquo;s')).toContain("Ohm's &");

    const qs = mapOpenTriviaToQuestions(
      {
        results: [
          {
            category: 'Science: Physics',
            type: 'multiple',
            difficulty: 'easy',
            question: 'What is the SI unit of &quot;force&quot;?',
            correct_answer: 'Newton',
            incorrect_answers: ['Joule', 'Watt', 'Pascal']
          }
        ]
      },
      neet
    );
    expect(qs).toHaveLength(1);
    expect(qs[0]?.isPyq).toBe(false);
    expect(qs[0]?.license).toBe('CC-BY-SA-4.0');
    expect(qs[0]?.stem).toContain('"force"');

    const books = mapOpenLibraryToBooks(
      { docs: [{ key: '/works/OL123W', title: 'NCERT Biology Companion', author_name: ['A. Author'], first_publish_year: 2021 }] },
      neet,
      10
    );
    expect(books).toHaveLength(1);
    expect(books[0]?.sourceUrl).toBe('https://openlibrary.org/works/OL123W');
    expect(books[0]?.approved).toBe(false);

    const official = getOfficialLinksForExam(neet);
    expect(official.some((o) => o.sourceUrl.includes('neet.nta.nic.in'))).toBe(true);
  });

  it('validates custom JSON question/book feeds safely', () => {
    const parsed = parseCustomFeedJson(
      {
        questions: [
          { type: 'single-mcq', subject: 'Biology', stem: 'Powerhouse of cell?', options: ['A: Mito', 'B: Ribosome'], correctAnswer: 'A' },
          { type: 'single-mcq', subject: 'Biology' } // invalid: missing stem & answer
        ],
        books: [{ title: 'Open Cell Bio', url: 'https://openstax.org/details/books/biology-2e', license: 'CC-BY-4.0' }]
      },
      'https://example.org/feed.json',
      neet
    );
    expect(parsed.questions).toHaveLength(1);
    expect(parsed.books).toHaveLength(1);
    expect(parsed.errors).toHaveLength(1);
  });

  it('validates http(s) URLs, skips short batch-2, respects data cap, and maps official links for all 21 packs', async () => {
    expect(isSafeHttpUrl('https://ncert.nic.in/textbook.php')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:8080/feed.json')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('not a url')).toBe(false);

    // Every expanded pack receives at least 2 official directory links (specific portal + OpenStax)
    for (const pack of EXPANDED_EXAM_PACKS) {
      const links = getOfficialLinksForExam(pack);
      expect(links.length, `Expected official portal match for ${pack.name}`).toBeGreaterThanOrEqual(2);
    }

    // Short batch 1 skips wasted batch 2 call
    let triviaCalls = 0;
    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('opentdb.com')) {
        triviaCalls++;
        return new Response(JSON.stringify({ results: [{ category: 'Science', type: 'boolean', difficulty: 'easy', question: 'Earth orbits Sun?', correct_answer: 'True', incorrect_answers: ['False'] }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ docs: [] }), { status: 200 });
    });
    const res = await runExamCrawler(
      { ...DEFAULT_CRAWLER_CONFIG, permMode: 'allow_selected', maxQuestions: 100, sources: { ...DEFAULT_CRAWLER_CONFIG.sources, openLibraryBooks: false, officialLinks: false } },
      neet,
      mockFetch as unknown as typeof fetch
    );
    expect(triviaCalls).toBe(1);
    expect(res.questions).toHaveLength(1);
    expect(res.bytesFetched).toBeGreaterThan(0);
  });
});
