import {
  backupArchiveSchema,
  databaseSnapshotSchema,
  encryptedEnvelopeSchema,
  type BackupArchive,
  type DatabaseSnapshot,
  type EncryptedBackupEnvelope
} from '@synadex/shared';
import type { DatabaseAdapter } from '@synadex/database';

export const APP_VERSION = '0.1.0';
const PBKDF2_ITERATIONS = 150000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function toBufferSource(view: Uint8Array): BufferSource {
  // Avoid cross-realm new ArrayBuffer() copies under jsdom/Vitest (Node 18 subtle.digest rejects them).
  return view as unknown as BufferSource;
}

export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalizeJson).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalizeJson(v)}`).join(',')}}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', toBufferSource(encoded));
  return bytesToHex(new Uint8Array(digest));
}

export async function createBackupArchive(adapter: DatabaseAdapter): Promise<BackupArchive> {
  const data = await adapter.exportSnapshot();
  const validatedData = databaseSnapshotSchema.parse(data);
  const sha256 = await sha256Hex(canonicalizeJson(validatedData));
  return {
    format: 'synadex-backup',
    formatVersion: 1,
    schemaVersion: adapter.schemaVersion,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    sourceEngine: adapter.engine,
    deviceId: adapter.deviceId,
    counts: {
      app_settings: validatedData.app_settings.length,
      module_states: validatedData.module_states.length,
      workspaces: validatedData.workspaces.length,
      notifications: validatedData.notifications.length,
      entity_records: validatedData.entity_records?.length ?? 0,
      documents: validatedData.documents?.length ?? 0,
      processing_jobs: validatedData.processing_jobs?.length ?? 0
    },
    sha256,
    data: validatedData
  };
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    toBufferSource(new TextEncoder().encode(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toBufferSource(salt),
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBackupArchive(
  archive: BackupArchive,
  passphrase: string
): Promise<EncryptedBackupEnvelope> {
  if (passphrase.trim().length < 6) {
    throw new Error('Passphrase must be at least 6 characters long.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(archive));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toBufferSource(iv) },
    key,
    toBufferSource(plaintext)
  );
  return {
    format: 'synadex-backup-encrypted',
    formatVersion: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-GCM-256',
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuf))
  };
}

export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  passphrase: string
): Promise<BackupArchive> {
  const parsedEnv = encryptedEnvelopeSchema.parse(envelope);
  const salt = base64ToBytes(parsedEnv.saltB64);
  const iv = base64ToBytes(parsedEnv.ivB64);
  const ciphertext = base64ToBytes(parsedEnv.ciphertextB64);
  const key = await deriveAesKey(passphrase, salt, parsedEnv.iterations);
  let plaintextBuf: ArrayBuffer;
  try {
    plaintextBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toBufferSource(iv) },
      key,
      toBufferSource(ciphertext)
    );
  } catch {
    throw new Error('Unable to decrypt backup. Check your passphrase or verify the file is intact.');
  }
  const json = JSON.parse(new TextDecoder().decode(plaintextBuf));
  return verifyBackupArchive(json);
}

export function isEncryptedEnvelope(raw: unknown): raw is EncryptedBackupEnvelope {
  return (
    typeof raw === 'object' &&
    raw !== null &&
    (raw as { format?: string }).format === 'synadex-backup-encrypted'
  );
}

export async function verifyBackupArchive(raw: unknown): Promise<BackupArchive> {
  const parsed = backupArchiveSchema.parse(raw);
  const computed = await sha256Hex(canonicalizeJson(parsed.data));
  if (computed !== parsed.sha256) {
    throw new Error('Backup integrity check failed: SHA-256 checksum mismatch.');
  }
  return parsed;
}

export interface RestorePreview {
  exportedAt: string;
  sourceEngine: BackupArchive['sourceEngine'];
  schemaVersion: number;
  appVersion: string;
  checksumValid: true;
  currentCounts: BackupArchive['counts'];
  incomingCounts: BackupArchive['counts'];
  hasSchemaMismatch: boolean;
}

export function buildRestorePreview(
  archive: BackupArchive,
  currentSnapshot: DatabaseSnapshot,
  currentSchemaVersion: number
): RestorePreview {
  return {
    exportedAt: archive.exportedAt,
    sourceEngine: archive.sourceEngine,
    schemaVersion: archive.schemaVersion,
    appVersion: archive.appVersion,
    checksumValid: true,
    currentCounts: {
      app_settings: currentSnapshot.app_settings.length,
      module_states: currentSnapshot.module_states.length,
      workspaces: currentSnapshot.workspaces.length,
      notifications: currentSnapshot.notifications.length,
      entity_records: currentSnapshot.entity_records?.length ?? 0,
      documents: currentSnapshot.documents?.length ?? 0,
      processing_jobs: currentSnapshot.processing_jobs?.length ?? 0
    },
    incomingCounts: archive.counts,
    hasSchemaMismatch: archive.schemaVersion !== currentSchemaVersion
  };
}

export async function restoreBackupArchive(
  adapter: DatabaseAdapter,
  archive: BackupArchive,
  mode: 'merge' | 'replace'
): Promise<void> {
  await verifyBackupArchive(archive);
  await adapter.importSnapshot(archive.data, mode);
  await adapter.setMeta('last_restore_at', new Date().toISOString());
}
