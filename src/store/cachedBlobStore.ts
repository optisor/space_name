import type { BlobInfo, BlobStore } from './blobStore';

/** Local byte storage for downloaded blobs. */
export interface ByteCache {
  get(id: string): Promise<Uint8Array | undefined>;
  set(id: string, bytes: Uint8Array): Promise<void>;
}

export class MemoryByteCache implements ByteCache {
  private map = new Map<string, Uint8Array>();
  async get(id: string) {
    return this.map.get(id)?.slice();
  }
  async set(id: string, bytes: Uint8Array) {
    this.map.set(id, bytes.slice());
  }
}

/** IndexedDB cache, so a planet keeps working offline once it has been downloaded. */
export class IdbByteCache implements ByteCache {
  private constructor(private db: IDBDatabase) {}

  static open(name = 'deepcore-blobs'): Promise<IdbByteCache> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB is not available'));
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('blobs');
      req.onsuccess = () => resolve(new IdbByteCache(req.result));
      req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
    });
  }

  get(id: string): Promise<Uint8Array | undefined> {
    return new Promise((resolve, reject) => {
      const req = this.db.transaction('blobs', 'readonly').objectStore('blobs').get(id);
      req.onsuccess = () => resolve(req.result ? new Uint8Array(req.result as ArrayBuffer) : undefined);
      req.onerror = () => reject(req.error);
    });
  }

  set(id: string, bytes: Uint8Array): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').put(bytes.slice().buffer, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

/** Reads through a local cache: each blob is downloaded once, then served from the local copy. */
export class CachedBlobStore implements BlobStore {
  constructor(private remote: BlobStore, private cache: ByteCache) {}

  list(): Promise<BlobInfo[]> {
    return this.remote.list();
  }

  async isCached(id: string): Promise<boolean> {
    return (await this.cache.get(id)) !== undefined;
  }

  async get(id: string): Promise<Uint8Array | null> {
    const local = await this.cache.get(id);
    if (local) return local;
    const bytes = await this.remote.get(id);
    if (bytes) await this.cache.set(id, bytes);
    return bytes;
  }

  async put(id: string, bytes: Uint8Array): Promise<void> {
    await this.remote.put(id, bytes);
    await this.cache.set(id, bytes);
  }
}
