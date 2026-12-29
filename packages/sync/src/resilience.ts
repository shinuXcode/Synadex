/* ============================================================================
 * Client-Side Resilience, TTL Cache, Rate Limiter, Failover & Circuit Breaker
 * Zero-backend equivalents of caching, load balancing, and abuse throttling
 * for BYOC WebDAV mirrors, static CDN feeds, and announcement endpoints.
 * ============================================================================ */

export class TtlCache<T> {
  private readonly store = new Map<string, { value: T; expiresAt: number }>();
  public hits = 0;
  public misses = 0;

  constructor(
    private readonly maxEntries = 100,
    private readonly defaultTtlMs = 5 * 60_000
  ) {}

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      this.misses++;
      return undefined;
    }
    // LRU touch
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs, now = Date.now()): void {
    if (this.store.has(key)) this.store.delete(key);
    if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expiresAt: now + ttlMs });
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export type CircuitState = 'closed' | 'open' | 'half-open';

export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures = 0;
  private openedAt = 0;

  constructor(
    private readonly failureThreshold = 3,
    private readonly cooldownMs = 30_000
  ) {}

  getState(now = Date.now()): CircuitState {
    if (this.state === 'open' && now - this.openedAt >= this.cooldownMs) {
      this.state = 'half-open';
    }
    return this.state;
  }

  canRequest(now = Date.now()): boolean {
    return this.getState(now) !== 'open';
  }

  recordSuccess(): void {
    this.failures = 0;
    this.state = 'closed';
  }

  recordFailure(now = Date.now()): void {
    this.failures++;
    if (this.failures >= this.failureThreshold || this.state === 'half-open') {
      this.state = 'open';
      this.openedAt = now;
    }
  }
}

export class RateLimiter {
  private readonly timestamps: number[] = [];

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  allow(now = Date.now()): boolean {
    while (this.timestamps.length > 0 && now - this.timestamps[0]! >= this.windowMs) {
      this.timestamps.shift();
    }
    if (this.timestamps.length >= this.maxRequests) return false;
    this.timestamps.push(now);
    return true;
  }
}

export function isSafeFeedUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'));
  } catch {
    return false;
  }
}

/**
 * BYOC multi-endpoint failover / round-robin load balancer with circuit breaker.
 */
export async function fetchWithFailover(
  endpoints: string[],
  breakers: Map<string, CircuitBreaker>,
  opts: { timeoutMs?: number; fetcher?: typeof fetch } = {}
): Promise<{ ok: true; url: string; text: string } | { ok: false; error: string }> {
  const valid = endpoints.map((e) => e.trim()).filter(isSafeFeedUrl);
  if (valid.length === 0) {
    return { ok: false, error: 'No valid HTTPS (or localhost) endpoints configured.' };
  }
  const doFetch = opts.fetcher ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 8000;
  let lastError = 'All endpoints unavailable or circuits open.';

  for (const url of valid) {
    let breaker = breakers.get(url);
    if (!breaker) {
      breaker = new CircuitBreaker(3, 30_000);
      breakers.set(url, breaker);
    }
    if (!breaker.canRequest()) {
      lastError = `Circuit open for ${url}`;
      continue;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await doFetch(url, { signal: ctrl.signal, credentials: 'omit' });
      if (!res.ok) {
        breaker.recordFailure();
        lastError = `${url} returned HTTP ${res.status}`;
        continue;
      }
      const text = await res.text();
      breaker.recordSuccess();
      return { ok: true, url, text };
    } catch (err) {
      breaker.recordFailure();
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, error: lastError };
}
