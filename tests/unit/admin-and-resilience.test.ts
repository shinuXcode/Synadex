import { describe, expect, it, vi } from 'vitest';
import { CircuitBreaker, fetchWithFailover, isSafeFeedUrl, RateLimiter, TtlCache } from '@synadex/sync';
import { LocalJobQueue } from '@synadex/core/job-queue';
import {
  buildDailyDigest,
  createAnnouncementFeed,
  createBroadcastItem,
  fetchRemoteAnnouncements,
  hashAdminPasscode,
  verifyAdminPasscode,
  verifyAnnouncementFeed
} from '@synadex/core/admin';

describe('Resilience Layer (TTL Cache, Circuit Breaker, Rate Limiter, Failover)', () => {
  it('caches values with TTL expiry and LRU eviction', () => {
    const cache = new TtlCache<string>(2, 1000);
    cache.set('a', '1', 1000, 0);
    cache.set('b', '2', 1000, 0);
    expect(cache.get('a', 500)).toBe('1'); // touches a -> b becomes oldest
    cache.set('c', '3', 1000, 600); // evicts b
    expect(cache.get('b', 600)).toBeUndefined();
    expect(cache.get('a', 1500)).toBeUndefined(); // expired
    expect(cache.get('c', 1000)).toBe('3');
  });

  it('opens circuit breaker after threshold and recovers via half-open', () => {
    const cb = new CircuitBreaker(2, 1000);
    expect(cb.canRequest(0)).toBe(true);
    cb.recordFailure(0);
    expect(cb.getState(100)).toBe('closed');
    cb.recordFailure(100);
    expect(cb.getState(200)).toBe('open');
    expect(cb.canRequest(500)).toBe(false);
    expect(cb.getState(1200)).toBe('half-open');
    cb.recordSuccess();
    expect(cb.getState(1300)).toBe('closed');
  });

  it('enforces sliding-window rate limiting and safe HTTPS URLs', () => {
    const rl = new RateLimiter(2, 1000);
    expect(rl.allow(0)).toBe(true);
    expect(rl.allow(100)).toBe(true);
    expect(rl.allow(200)).toBe(false);
    expect(rl.allow(1100)).toBe(true);

    expect(isSafeFeedUrl('https://example.org/announcements.json')).toBe(true);
    expect(isSafeFeedUrl('http://127.0.0.1:4173/feed.json')).toBe(true);
    expect(isSafeFeedUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeFeedUrl('http://insecure.example.com/feed.json')).toBe(false);
  });

  it('fails over across BYOC mirrors when primary fails', async () => {
    const breakers = new Map<string, CircuitBreaker>();
    const mockFetch = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('fail', { status: 503 }))
      .mockResolvedValueOnce(new Response('ok-mirror', { status: 200 }));
    const res = await fetchWithFailover(
      ['https://mirror1.example.org/a.json', 'https://mirror2.example.org/a.json'],
      breakers,
      { fetcher: mockFetch }
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.url).toBe('https://mirror2.example.org/a.json');
      expect(res.text).toBe('ok-mirror');
    }
  });
});

describe('LocalJobQueue', () => {
  it('retries failed jobs up to maxRetries and completes', async () => {
    const q = new LocalJobQueue(2);
    let tries = 0;
    const out = await q.enqueue('flaky-task', async () => {
      tries++;
      if (tries < 2) throw new Error('transient');
      return 'done-ok';
    }, 1);
    expect(out).toBe('done-ok');
    expect(tries).toBe(2);
  });
});

describe('Admin Notification Center & Broadcast Feed', () => {
  it('hashes and verifies PBKDF2 admin passcodes', async () => {
    const { pinHashHex, saltHex } = await hashAdminPasscode('Admin#2026');
    expect(await verifyAdminPasscode('Admin#2026', pinHashHex, saltHex)).toBe(true);
    expect(await verifyAdminPasscode('wrong', pinHashHex, saltHex)).toBe(false);
  });

  it('creates, signs, verifies, rejects tampered feeds, and builds priority digest', async () => {
    const bc1 = createBroadcastItem({
      title: 'v0.2.1 Update',
      body: 'New syllabus fixes live.',
      category: 'update',
      priority: 'important',
      version: '0.2.1',
      actionUrl: 'https://example.org/changelog'
    });
    const bc2 = createBroadcastItem({
      title: 'Urgent Exam Notice',
      body: 'Verify official NTA portal.',
      category: 'exam',
      priority: 'urgent',
      targetExam: 'jee-main'
    });
    expect(bc1.ok && bc2.ok).toBe(true);
    if (!bc1.ok || !bc2.ok) return;

    const bad = createBroadcastItem({ title: 'Bad', body: 'x', category: 'tip', priority: 'normal', actionUrl: 'javascript:alert(1)' });
    expect(bad.ok).toBe(false);

    const feed = await createAnnouncementFeed([bc1.item, bc2.item], 'Synadex Admin', 'hmac-secret');
    const raw = JSON.stringify(feed);

    const ok = await verifyAnnouncementFeed(raw, 'hmac-secret');
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.signatureVerified).toBe(true);

    const wrong = await verifyAnnouncementFeed(raw, 'bad-key');
    expect(wrong.ok).toBe(false);

    const tampered = JSON.stringify({ ...feed, items: [{ ...bc1.item, title: 'Hacked' }] });
    expect((await verifyAnnouncementFeed(tampered, 'hmac-secret')).ok).toBe(false);

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(raw, { status: 200 }));
    const remote = await fetchRemoteAnnouncements(['https://feeds.example.org/announcements.json'], {
      passphrase: 'hmac-secret',
      fetcher: mockFetch
    });
    expect(remote.ok).toBe(true);

    const digest = buildDailyDigest([bc1.item, bc2.item], 'jee-main');
    expect(digest[0]?.priority).toBe('urgent');
    expect(buildDailyDigest([bc1.item, bc2.item], 'neet-ug')).toHaveLength(1);
  });
});
