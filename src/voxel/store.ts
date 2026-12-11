import { DigGrids, decodeChunk, encodeChunk, parseChunkKey } from './digGrid';

/** A tiny async key-value store: IndexedDB in the browser, memory in tests. */
export interface KvBackend {
  get(key: string): Promise<Uint8Array | undefined>;
  put(key: string, value: Uint8Array): Promise<void>;
  delete(key: string): Promise<void>;
  /** Applies puts and deletes (value null) together, in one transaction where the backend has them. */
  write(entries: [string, Uint8Array | null][]): Promise<void>;
  /** Keys that start with prefix, sorted. */
  keys(prefix: string): Promise<string[]>;
}

export class MemoryKv implements KvBackend {
  private readonly m = new Map<string, Uint8Array>();
  async get(key: string): Promise<Uint8Array | undefined> {
    return this.m.get(key);
  }
  async put(key: string, value: Uint8Array): Promise<void> {
    this.m.set(key, value.slice());
  }
  async delete(key: string): Promise<void> {
    this.m.delete(key);
  }
  async write(entries: [string, Uint8Array | null][]): Promise<void> {
    for (const [k, v] of entries) {
      if (v) this.m.set(k, v.slice());
      else this.m.delete(k);
    }
  }
  async keys(prefix: string): Promise<string[]> {
    return [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort();
  }
}

const STORE = 'chunks';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** IndexedDB, or null when it is missing, refuses a test write (as private windows can) or does not answer within timeoutMs. */
export async function openIdbKv(name = 'deepcore-digs', timeoutMs = 0): Promise<KvBackend | null> {
  if (typeof indexedDB === 'undefined') return null;
  const open = openIdbKvNow(name);
  if (!timeoutMs) return open;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    return await Promise.race([open, late]);
  } finally {
    clearTimeout(timer);
  }
}

async function openIdbKvNow(name: string): Promise<KvBackend | null> {
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('the dig database is blocked by another tab'));
    });
    const store = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
    const kv: KvBackend = {
      async get(key) {
        const v: unknown = await req(store('readonly').get(key));
        return v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : undefined;
      },
      async put(key, value) {
        await req(store('readwrite').put(value, key));
      },
      async delete(key) {
        await req(store('readwrite').delete(key));
      },
      write(entries) {
        return new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE, 'readwrite');
          const os = tx.objectStore(STORE);
          for (const [k, v] of entries) {
            if (v) os.put(v, k);
            else os.delete(k);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error ?? new Error('the save was aborted'));
        });
      },
      async keys(prefix) {
        const all = await req(store('readonly').getAllKeys(IDBKeyRange.bound(prefix, `${prefix}￿`)));
        return all.map(String).sort();
      },
    };
    await kv.put('__probe__', new Uint8Array([1]));
    await kv.delete('__probe__');
    return kv;
  } catch {
    return null;
  }
}

export interface LoadedDigs {
  grids: DigGrids;
  /** Chunks saved under another generator version: set aside, not applied. */
  stale: number;
  /** Keys whose bytes did not decode; skipped. */
  corrupt: string[];
}

/** Dig grids per planet, keyed by planet id, generator version and chunk. */
export class DigStore {
  constructor(private readonly kv: KvBackend) {}

  static key(planetId: string, version: number, chunk: string): string {
    return `${planetId}/${version}/${chunk}`;
  }

  async load(planetId: string, version: number): Promise<LoadedDigs> {
    const grids = new DigGrids();
    const corrupt: string[] = [];
    let stale = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      const [, v, chunk] = key.split('/');
      if (Number(v) !== version) {
        stale++;
        continue;
      }
      try {
        parseChunkKey(chunk);
        const bytes = await this.kv.get(key);
        if (bytes) grids.put(chunk, decodeChunk(bytes));
      } catch {
        corrupt.push(key);
      }
    }
    return { grids, stale, corrupt };
  }

  /** Writes the named chunks; a chunk without a dig grid any more is deleted. */
  async save(planetId: string, version: number, digs: DigGrids, chunks: Iterable<string>): Promise<void> {
    const entries: [string, Uint8Array | null][] = [];
    for (const chunk of chunks) {
      const c = digs.chunk(chunk);
      entries.push([DigStore.key(planetId, version, chunk), c ? encodeChunk(c) : null]);
    }
    if (entries.length) await this.kv.write(entries);
  }

  async clearStale(planetId: string, version: number): Promise<number> {
    let n = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      if (Number(key.split('/')[1]) === version) continue;
      await this.kv.delete(key);
      n++;
    }
    return n;
  }
}
