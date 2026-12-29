/* ============================================================================
 * Admin Notification Center & Broadcast Feed (@synadex/core/admin)
 * Zero-backend update & announcement push system:
 * - Admin creates/signs broadcasts locally (gated by user-configured PBKDF2 PIN).
 * - Exports static `announcements.json` (host free on Vercel / GitHub Pages / Gist).
 * - Clients poll configured HTTPS mirror URLs via BYOC Circuit Breaker + Failover.
 * - Zero hardcoded backdoor passwords, zero tracking, zero mandatory server.
 * ============================================================================ */

import { CircuitBreaker, fetchWithFailover, isSafeFeedUrl, TtlCache } from '@synadex/sync';

export type BroadcastCategory = 'update' | 'exam' | 'announcement' | 'maintenance' | 'tip';
export type BroadcastPriority = 'normal' | 'important' | 'urgent';

export interface AdminBroadcast {
  id: string;
  title: string;
  body: string;
  category: BroadcastCategory;
  priority: BroadcastPriority;
  targetExam: string; // 'all' or exam id/name
  version?: string;
  actionUrl?: string;
  createdAt: string;
  expiresAt?: string;
  read?: boolean;
  dismissed?: boolean;
  snoozedUntil?: number | null;
}

export interface AnnouncementFeedBundle {
  format: 'synadex-announcements';
  schemaVersion: 1;
  publisher: string;
  generatedAt: string;
  sha256: string;
  signed: boolean;
  signatureHmac?: string;
  items: AdminBroadcast[];
}

export interface AdminAuthConfig {
  pinHashHex: string;
  saltHex: string;
  feedUrls: string[];
  publisher: string;
  lastCheckedAt?: string;
}

function bytesToHex(buf: Uint8Array): string {
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

async function sha256Text(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return bytesToHex(new Uint8Array(digest));
}

async function hmacSha256(text: string, passphrase: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(passphrase), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return bytesToHex(new Uint8Array(sig));
}

export async function hashAdminPasscode(passcode: string, existingSaltHex?: string): Promise<{ pinHashHex: string; saltHex: string }> {
  const salt = existingSaltHex ? hexToBytes(existingSaltHex) : crypto.getRandomValues(new Uint8Array(16));
  const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 100_000, hash: 'SHA-256' },
    keyMat,
    256
  );
  return {
    pinHashHex: bytesToHex(new Uint8Array(bits)),
    saltHex: bytesToHex(salt)
  };
}

export async function verifyAdminPasscode(passcode: string, pinHashHex: string, saltHex: string): Promise<boolean> {
  if (!passcode || !pinHashHex || !saltHex) return false;
  const derived = await hashAdminPasscode(passcode, saltHex);
  return derived.pinHashHex === pinHashHex;
}

export function createBroadcastItem(input: {
  title: string;
  body: string;
  category: BroadcastCategory;
  priority: BroadcastPriority;
  targetExam?: string;
  version?: string;
  actionUrl?: string;
  expiresAt?: string;
}): { ok: true; item: AdminBroadcast } | { ok: false; error: string } {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body) return { ok: false, error: 'Title and message body are required.' };
  const url = input.actionUrl?.trim() ?? '';
  if (url && !isSafeFeedUrl(url)) {
    return { ok: false, error: 'Action URL must use https:// (or http://localhost).' };
  }
  return {
    ok: true,
    item: {
      id: `bc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      category: input.category,
      priority: input.priority,
      targetExam: input.targetExam?.trim() || 'all',
      ...(input.version?.trim() ? { version: input.version.trim() } : {}),
      ...(url ? { actionUrl: url } : {}),
      createdAt: new Date().toISOString(),
      ...(input.expiresAt?.trim() ? { expiresAt: input.expiresAt.trim() } : {}),
      read: false,
      dismissed: false,
      snoozedUntil: null
    }
  };
}

export async function createAnnouncementFeed(
  items: AdminBroadcast[],
  publisher: string,
  passphrase?: string
): Promise<AnnouncementFeedBundle> {
  const cleanItems = items.map(({ read: _r, dismissed: _d, snoozedUntil: _s, ...rest }) => rest);
  const sha256 = await sha256Text(JSON.stringify(cleanItems));
  const pass = passphrase?.trim() ?? '';
  const signatureHmac = pass ? await hmacSha256(`${sha256}:${publisher}`, pass) : undefined;
  return {
    format: 'synadex-announcements',
    schemaVersion: 1,
    publisher: publisher.trim() || 'Synadex Admin',
    generatedAt: new Date().toISOString(),
    sha256,
    signed: Boolean(signatureHmac),
    ...(signatureHmac ? { signatureHmac } : {}),
    items: cleanItems
  };
}

export async function verifyAnnouncementFeed(
  rawJson: string,
  passphrase?: string
): Promise<{ ok: true; bundle: AnnouncementFeedBundle; signatureVerified: boolean } | { ok: false; error: string }> {
  let obj: unknown;
  try {
    obj = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON feed.' };
  }
  const b = obj as Partial<AnnouncementFeedBundle>;
  if (!b || b.format !== 'synadex-announcements' || b.schemaVersion !== 1 || !Array.isArray(b.items) || !b.sha256) {
    return { ok: false, error: 'Not a valid synadex-announcements v1 feed.' };
  }
  const expected = await sha256Text(JSON.stringify(b.items));
  if (expected !== b.sha256) {
    return { ok: false, error: 'Integrity failure: feed SHA-256 checksum mismatch (tampered).' };
  }
  let signatureVerified = false;
  if (b.signed && b.signatureHmac) {
    const pass = passphrase?.trim() ?? '';
    if (!pass) return { ok: false, error: 'Feed is HMAC-signed — enter the verification passphrase.' };
    const sig = await hmacSha256(`${b.sha256}:${b.publisher ?? ''}`, pass);
    if (sig !== b.signatureHmac) return { ok: false, error: 'Signature mismatch — wrong passphrase.' };
    signatureVerified = true;
  }
  const safeItems = b.items.filter(
    (it) => it && typeof it.title === 'string' && typeof it.body === 'string' && (!it.actionUrl || isSafeFeedUrl(it.actionUrl))
  );
  return {
    ok: true,
    bundle: { ...(b as AnnouncementFeedBundle), items: safeItems },
    signatureVerified
  };
}

const feedCache = new TtlCache<AnnouncementFeedBundle>(16, 60_000);
const feedBreakers = new Map<string, CircuitBreaker>();

export async function fetchRemoteAnnouncements(
  urls: string[],
  opts: { passphrase?: string; bypassCache?: boolean; fetcher?: typeof fetch } = {}
): Promise<{ ok: true; bundle: AnnouncementFeedBundle; sourceUrl: string; fromCache: boolean } | { ok: false; error: string }> {
  const cacheKey = urls.join('|');
  if (!opts.bypassCache) {
    const cached = feedCache.get(cacheKey);
    if (cached) return { ok: true, bundle: cached, sourceUrl: urls[0] ?? '', fromCache: true };
  }
  const res = await fetchWithFailover(urls, feedBreakers, { fetcher: opts.fetcher });
  if (!res.ok) return res;
  const verified = await verifyAnnouncementFeed(res.text, opts.passphrase);
  if (!verified.ok) return verified;
  feedCache.set(cacheKey, verified.bundle);
  return { ok: true, bundle: verified.bundle, sourceUrl: res.url, fromCache: false };
}

export function buildDailyDigest(items: AdminBroadcast[], activeExam = 'all', now = Date.now()): AdminBroadcast[] {
  return items
    .filter((b) => !b.dismissed)
    .filter((b) => !b.snoozedUntil || b.snoozedUntil <= now)
    .filter((b) => !b.expiresAt || Date.parse(b.expiresAt) > now)
    .filter((b) => b.targetExam === 'all' || activeExam === 'all' || b.targetExam.toLowerCase() === activeExam.toLowerCase())
    .sort((a, b) => {
      const rank = { urgent: 0, important: 1, normal: 2 };
      return (rank[a.priority] ?? 2) - (rank[b.priority] ?? 2) || Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
}
