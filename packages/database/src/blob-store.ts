import type { BlobBackendId } from '@synadex/shared';

export const BLOB_BACKEND_LOCK_KEY = 'synadex.blob.active_backend';
const OPFS_BLOB_DIR = 'synadex-blobs-v1';
const IDB_BLOB_DB = 'synadex_blobs_v1';
const IDB_BLOB_STORE = 'blobs';

export interface StoredBlobMeta {
  key: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
}

/**
 * Content-addressed binary blob store keyed by full-file SHA-256 hex.
 * Stores original documents (PDFs, images, CSVs, etc.) strictly ONCE as raw binary
 * — never base64-inflated inside JSON rows.
 */
export interface BlobStoreAdapter {
  readonly backend: BlobBackendId;
  put(key: string, bytes: Uint8Array, mimeType: string): Promise<{ deduplicated: boolean; sizeBytes: number }>;
  get(key: string): Promise<{ bytes: Uint8Array; mimeType: string } | null>;
  has(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  listKeys(): Promise<string[]>;
  estimateBytes(): Promise<number>;
  clear(): Promise<void>;
}

/** Pure in-memory blob store for deterministic unit tests. */
export class MemoryBlobStore implements BlobStoreAdapter {
  readonly backend = 'memory' as const;
  private readonly map = new Map<string, { bytes: Uint8Array; mimeType: string }>();

  async put(key: string, bytes: Uint8Array, mimeType: string) {
    if (this.map.has(key)) {
      return { deduplicated: true, sizeBytes: this.map.get(key)!.bytes.byteLength };
    }
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    this.map.set(key, { bytes: copy, mimeType });
    return { deduplicated: false, sizeBytes: copy.byteLength };
  }

  async get(key: string) {
    const entry = this.map.get(key);
    if (!entry) return null;
    const copy = new Uint8Array(entry.bytes.byteLength);
    copy.set(entry.bytes);
    return { bytes: copy, mimeType: entry.mimeType };
  }

  async has(key: string) {
    return this.map.has(key);
  }

  async delete(key: string) {
    this.map.delete(key);
  }

  async listKeys() {
    return Array.from(this.map.keys());
  }

  async estimateBytes() {
    let total = 0;
    for (const v of this.map.values()) total += v.bytes.byteLength;
    return total;
  }

  async clear() {
    this.map.clear();
  }
}

interface StoredIdbRecord extends StoredBlobMeta {
  data: ArrayBuffer;
}

function openIdbBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_BLOB_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_BLOB_STORE)) {
        db.createObjectStore(IDB_BLOB_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB blob store.'));
  });
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB blob operation failed.'));
  });
}

/** Binary IndexedDB fallback blob store (no base64 inflation). */
export class IndexedDbBlobStore implements BlobStoreAdapter {
  readonly backend = 'idb' as const;

  constructor(private readonly db: IDBDatabase) {}

  static async open(): Promise<IndexedDbBlobStore> {
    if (typeof indexedDB === 'undefined') {
      throw new Error('IndexedDB is unavailable in this runtime.');
    }
    const db = await openIdbBlobDb();
    return new IndexedDbBlobStore(db);
  }

  private tx(mode: IDBTransactionMode): IDBObjectStore {
    return this.db.transaction(IDB_BLOB_STORE, mode).objectStore(IDB_BLOB_STORE);
  }

  async has(key: string): Promise<boolean> {
    const existing = await idbReq(this.tx('readonly').count(key));
    return existing > 0;
  }

  async put(key: string, bytes: Uint8Array, mimeType: string) {
    if (await this.has(key)) {
      return { deduplicated: true, sizeBytes: bytes.byteLength };
    }
    const buf = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buf).set(bytes);
    const rec: StoredIdbRecord = {
      key,
      mimeType,
      sizeBytes: bytes.byteLength,
      createdAt: Date.now(),
      data: buf
    };
    await idbReq(this.tx('readwrite').put(rec));
    return { deduplicated: false, sizeBytes: bytes.byteLength };
  }

  async get(key: string) {
    const rec = (await idbReq(this.tx('readonly').get(key))) as StoredIdbRecord | undefined;
    if (!rec) return null;
    return { bytes: new Uint8Array(rec.data), mimeType: rec.mimeType };
  }

  async delete(key: string) {
    await idbReq(this.tx('readwrite').delete(key));
  }

  async listKeys(): Promise<string[]> {
    const keys = await idbReq(this.tx('readonly').getAllKeys());
    return keys.map(String);
  }

  async estimateBytes(): Promise<number> {
    const all = (await idbReq(this.tx('readonly').getAll())) as StoredIdbRecord[];
    return all.reduce((sum, r) => sum + (r.sizeBytes || r.data.byteLength), 0);
  }

  async clear(): Promise<void> {
    await idbReq(this.tx('readwrite').clear());
  }
}

/** Primary OPFS content-addressed binary blob store for large offline PDFs/images. */
export class OpfsBlobStore implements BlobStoreAdapter {
  readonly backend = 'opfs' as const;

  constructor(private readonly dir: FileSystemDirectoryHandle) {}

  static async open(): Promise<OpfsBlobStore> {
    if (typeof navigator === 'undefined' || typeof navigator.storage?.getDirectory !== 'function') {
      throw new Error('OPFS is unavailable in this browser.');
    }
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(OPFS_BLOB_DIR, { create: true });
    // Probe writable support (some restricted contexts expose getDirectory without createWritable).
    const testHandle = await dir.getFileHandle('.probe', { create: true });
    if (typeof testHandle.createWritable !== 'function') {
      throw new Error('OPFS createWritable is not supported in this context.');
    }
    await dir.removeEntry('.probe').catch(() => {});
    return new OpfsBlobStore(dir);
  }

  private safeName(key: string): string {
    return key.replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  async has(key: string): Promise<boolean> {
    try {
      await this.dir.getFileHandle(this.safeName(key), { create: false });
      return true;
    } catch {
      return false;
    }
  }

  async put(key: string, bytes: Uint8Array, mimeType: string) {
    const name = this.safeName(key);
    if (await this.has(key)) {
      return { deduplicated: true, sizeBytes: bytes.byteLength };
    }
    const fh = await this.dir.getFileHandle(name, { create: true });
    const writable = await fh.createWritable();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    await writable.write(copy as unknown as BufferSource);
    await writable.close();

    const metaHandle = await this.dir.getFileHandle(`${name}.meta.json`, { create: true });
    const metaWriter = await metaHandle.createWritable();
    await metaWriter.write(JSON.stringify({ key, mimeType, sizeBytes: bytes.byteLength, createdAt: Date.now() }));
    await metaWriter.close();

    return { deduplicated: false, sizeBytes: bytes.byteLength };
  }

  async get(key: string) {
    const name = this.safeName(key);
    try {
      const fh = await this.dir.getFileHandle(name, { create: false });
      const file = await fh.getFile();
      const bytes = new Uint8Array(await file.arrayBuffer());
      let mimeType = 'application/octet-stream';
      try {
        const mh = await this.dir.getFileHandle(`${name}.meta.json`, { create: false });
        const metaText = await (await mh.getFile()).text();
        const meta = JSON.parse(metaText) as Partial<StoredBlobMeta>;
        if (meta.mimeType) mimeType = meta.mimeType;
      } catch {
        // Default MIME if sidecar missing.
      }
      return { bytes, mimeType };
    } catch {
      return null;
    }
  }

  async delete(key: string) {
    const name = this.safeName(key);
    await this.dir.removeEntry(name).catch(() => {});
    await this.dir.removeEntry(`${name}.meta.json`).catch(() => {});
  }

  async listKeys(): Promise<string[]> {
    const keys: string[] = [];
    const iter = (this.dir as unknown as { keys: () => AsyncIterable<string> }).keys();
    for await (const name of iter) {
      if (!name.endsWith('.meta.json') && name !== '.probe') keys.push(name);
    }
    return keys;
  }

  async estimateBytes(): Promise<number> {
    let total = 0;
    const keys = await this.listKeys();
    for (const k of keys) {
      try {
        const fh = await this.dir.getFileHandle(k, { create: false });
        total += (await fh.getFile()).size;
      } catch {
        // Skip disappearing entry.
      }
    }
    return total;
  }

  async clear(): Promise<void> {
    const iter = (this.dir as unknown as { keys: () => AsyncIterable<string> }).keys();
    const names: string[] = [];
    for await (const name of iter) names.push(name);
    for (const name of names) {
      await this.dir.removeEntry(name).catch(() => {});
    }
  }
}

let cachedBlobStorePromise: Promise<BlobStoreAdapter> | null = null;

/**
 * Single-active-backend content-addressed blob store opener (OPFS primary -> IDB fallback).
 * Never dual-writes binary blobs.
 */
export function openDefaultBlobStore(): Promise<BlobStoreAdapter> {
  if (cachedBlobStorePromise) return cachedBlobStorePromise;
  cachedBlobStorePromise = (async () => {
    let locked: string | null = null;
    try {
      locked = localStorage.getItem(BLOB_BACKEND_LOCK_KEY);
    } catch {
      locked = null;
    }

    if (locked === 'idb') {
      return IndexedDbBlobStore.open();
    }

    try {
      const opfs = await OpfsBlobStore.open();
      try {
        localStorage.setItem(BLOB_BACKEND_LOCK_KEY, 'opfs');
      } catch {
        // Ignore private mode storage restriction.
      }
      return opfs;
    } catch {
      if (locked === 'opfs') {
        throw new Error('Locked OPFS blob store is temporarily unavailable. Refusing silent empty fallback.');
      }
      const idb = await IndexedDbBlobStore.open();
      try {
        localStorage.setItem(BLOB_BACKEND_LOCK_KEY, 'idb');
      } catch {
        // Ignore private mode storage restriction.
      }
      return idb;
    }
  })();
  cachedBlobStorePromise.catch(() => {
    cachedBlobStorePromise = null;
  });
  return cachedBlobStorePromise;
}

export function resetBlobStoreCacheForTests(): void {
  cachedBlobStorePromise = null;
}
