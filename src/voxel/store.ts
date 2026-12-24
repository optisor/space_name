import { decodePlayer, encodePlayer, type PlayerRecord } from '../game/save';
import { BlockGrids, decodeChunk, encodeChunk, parseChunkKey } from './blocks';
import { BlockDamage } from './damage';
import type { Vec3 } from './solidity';
import { Stock } from './stock';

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
  grids: BlockGrids;
  /** Chunks saved under another generator version or an older format (smooth-carving digs): set aside, not applied. */
  stale: number;
  /** Keys whose bytes did not decode; skipped. */
  corrupt: string[];
}

/** The key's format marker: block-state grids. Keys without it hold smooth-carving digs. */
const FORMAT = 'blocks';

/**
 * Block grids keyed by id, generator version, format marker and chunk; the stock, block damage and player record keyed
 * by id alone (no "/", so they never show among the chunks and clearing stale chunks leaves them). The viewer saves
 * under a planet's id; the game saves under a run's id (`runId`: the planet and a landing zone).
 */
export class DigStore {
  constructor(private readonly kv: KvBackend) {}

  static key(planetId: string, version: number, chunk: string): string {
    return `${planetId}/${version}/${FORMAT}/${chunk}`;
  }

  static stockKey(planetId: string): string {
    return `${planetId}#stock`;
  }

  static damageKey(planetId: string): string {
    return `${planetId}#damage`;
  }

  static playerKey(planetId: string): string {
    return `${planetId}#player`;
  }

  /**
   * A run's id: the planet and the landing zone (its index in landingAreas). Every value the game saves for a run
   * (grids, damage, player record) is kept under it in place of a planet id. Planet ids never hold "@", and every
   * key's id part ends at "/" or "#", so a run's keys never mix with its planet's or another zone's.
   */
  static runId(planetId: string, pad: number): string {
    return `${planetId}@${pad}`;
  }

  /** A key of this planet that is current: this generator version and the block format. */
  private static current(key: string, version: number): string | null {
    const p = key.split('/');
    return p.length === 4 && Number(p[1]) === version && p[2] === FORMAT ? p[3] : null;
  }

  async load(planetId: string, version: number): Promise<LoadedDigs> {
    const grids = new BlockGrids();
    const corrupt: string[] = [];
    let stale = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      const chunk = DigStore.current(key, version);
      if (chunk === null) {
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

  /** Writes the named chunks; a chunk without a block grid any more is deleted. */
  async save(planetId: string, version: number, blocks: BlockGrids, chunks: Iterable<string>): Promise<void> {
    const entries: [string, Uint8Array | null][] = [];
    for (const chunk of chunks) {
      const g = blocks.chunk(chunk);
      entries.push([DigStore.key(planetId, version, chunk), g ? encodeChunk(g) : null]);
    }
    if (entries.length) await this.kv.write(entries);
  }

  /** Deletes this planet's stale chunks (another version, or smooth-carving digs); returns how many. */
  async clearStale(planetId: string, version: number): Promise<number> {
    let n = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      if (DigStore.current(key, version) !== null) continue;
      await this.kv.delete(key);
      n++;
    }
    return n;
  }

  /** The planet's stock; empty when none was saved or it does not decode. */
  async loadStock(planetId: string): Promise<Stock> {
    const bytes = await this.kv.get(DigStore.stockKey(planetId));
    if (!bytes) return new Stock();
    try {
      return Stock.decode(bytes);
    } catch {
      return new Stock();
    }
  }

  async saveStock(planetId: string, stock: Stock): Promise<void> {
    await this.kv.put(DigStore.stockKey(planetId), stock.encode());
  }

  /** The planet's block damage; empty when none was saved, it was saved under another generator version, or it does not decode. */
  async loadDamage(planetId: string, version: number): Promise<BlockDamage> {
    const bytes = await this.kv.get(DigStore.damageKey(planetId));
    if (!bytes) return new BlockDamage();
    try {
      return BlockDamage.decode(bytes, version);
    } catch (err) {
      console.warn(`Saved block damage for ${planetId} could not be read and is dropped: ${err instanceof Error ? err.message : String(err)}`);
      return new BlockDamage();
    }
  }

  async saveDamage(planetId: string, version: number, damage: BlockDamage): Promise<void> {
    await this.kv.put(DigStore.damageKey(planetId), damage.encode(version));
  }

  /** The planet's on-foot player record; `corrupt` when one is saved but does not decode. */
  async loadPlayer(planetId: string, landers?: readonly Vec3[]): Promise<{ record: PlayerRecord | null; corrupt: boolean }> {
    const bytes = await this.kv.get(DigStore.playerKey(planetId));
    if (!bytes) return { record: null, corrupt: false };
    try {
      return { record: decodePlayer(bytes, landers), corrupt: false };
    } catch (err) {
      console.warn(`Saved player for ${planetId} could not be read: ${err instanceof Error ? err.message : String(err)}`);
      return { record: null, corrupt: true };
    }
  }

  async savePlayer(planetId: string, r: PlayerRecord): Promise<void> {
    await this.kv.put(DigStore.playerKey(planetId), encodePlayer(r));
  }

  /** The journey's record (flight design, part 2), and what is kept under it: a planet's ground, and its digs under `groundId`. */
  static readonly JOURNEY = 'journey#record';
  static groundId(planetId: string): string {
    return `${planetId}@j`;
  }
  static groundKey(planetId: string): string {
    return `${planetId}@j#ground`;
  }

  /** The journey's bytes, or a planet's ground's; undefined when none are saved. */
  loadRecord(key: string): Promise<Uint8Array | undefined> {
    return this.kv.get(key);
  }

  /** Writes the journey and the ground of the planet it is on in one go: things move between the two. */
  async saveJourney(journey: Uint8Array, planetId: string | null, ground: Uint8Array | null): Promise<void> {
    await this.kv.write([[DigStore.JOURNEY, journey], ...(planetId && ground ? [[DigStore.groundKey(planetId), ground] as [string, Uint8Array]] : [])]);
  }

  async saveGround(planetId: string, ground: Uint8Array): Promise<void> {
    await this.kv.put(DigStore.groundKey(planetId), ground);
  }

  /** Keeps a record that could not be read beside the new one, so nothing is written over it. */
  async setAside(key: string): Promise<void> {
    const bytes = await this.kv.get(key);
    if (!bytes) return;
    let n = 1;
    while (await this.kv.get(`${key}-bad${n}`)) n++;
    await this.kv.write([[`${key}-bad${n}`, bytes], [key, null]]);
  }

  /**
   * Keeps the journey and what is on its planets as they are now under a name of their own, once: a copy already there
   * stays. Clearing the journey leaves it.
   */
  async keepCopy(name: string): Promise<void> {
    const at = (k: string) => `${name}:${k.replace('@j', '')}`;
    if (await this.kv.get(at(DigStore.JOURNEY))) return;
    const keys = [DigStore.JOURNEY, ...(await this.grounds()).map((id) => DigStore.groundKey(id))], out: [string, Uint8Array][] = [];
    for (const k of keys) {
      const b = await this.kv.get(k);
      if (b) out.push([at(k), b]);
    }
    if (out.length) await this.kv.write(out);
  }

  /** The planets this journey has a ground on. */
  async grounds(): Promise<string[]> {
    return (await this.kv.keys('')).filter((k) => k.endsWith('@j#ground')).map((k) => k.slice(0, -'@j#ground'.length));
  }

  /** Forgets the journey, with every ground and dig of it. The games from before journeys stay. */
  async clearJourney(): Promise<void> {
    const keys = (await this.kv.keys('')).filter((k) => k === DigStore.JOURNEY || /@j[/#]/.test(k));
    await this.kv.write(keys.map((k): [string, null] => [k, null]));
  }

  /** Every game saved before there were journeys: a planet's landing zone each, or (older still) a planet with none. */
  async oldRuns(): Promise<{ planetId: string; pad: number | null }[]> {
    const out: { planetId: string; pad: number | null }[] = [];
    for (const k of await this.kv.keys('')) {
      const m = /^([^@/#]+)(?:@(\d+))?#player$/.exec(k);
      if (m) out.push({ planetId: m[1], pad: m[2] === undefined ? null : Number(m[2]) });
    }
    return out;
  }

  /** Deletes everything saved under an id (a planet or a run): block grids of every version, stock, damage, player record. */
  async clearPlanet(planetId: string): Promise<void> {
    const keys = [...(await this.kv.keys(`${planetId}/`)), DigStore.stockKey(planetId), DigStore.damageKey(planetId), DigStore.playerKey(planetId)];
    await this.kv.write(keys.map((k): [string, null] => [k, null]));
  }
}
