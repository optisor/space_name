import { TUNING as T } from '../data/tuning';
import type { DigStore } from './store';

/** What a value is saved under: a planet, or a planet's run. Only the id and the generator version are read. */
export interface SaveTarget {
  meta: { id: string; generatorVersion: number };
}

export interface LaterSave<V> {
  /** Holds the planet's value for a write a moment later (an earlier different value or planet is written first). */
  queue(p: SaveTarget, value: V): void;
  /** Writes a waiting value now; resolves when it and every earlier write are done. */
  flush(): Promise<void>;
}

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * A planet's value saved whole (the stock, the block damage, the player record): a moment after it last changed, and
 * no later than saveMaxWaitMs after the first change, as block grids are saved. A store that is missing or failing is
 * told through `noSave` (each time; the caller says it once). A load waits for `flush` so it reads the latest write.
 */
export function laterSave<V>(
  digStore: Promise<DigStore | null>,
  what: string,
  write: (ds: DigStore, id: string, version: number, value: V) => Promise<void>,
  noSave: () => void,
): LaterSave<V> {
  let pending: { id: string; version: number; value: V; since: number; timer: ReturnType<typeof setTimeout> } | null = null;
  let writes: Promise<void> = Promise.resolve();
  const flush = (): Promise<void> => {
    const t = pending;
    if (t) {
      clearTimeout(t.timer);
      pending = null;
      writes = writes.then(async () => {
        try {
          const ds = await digStore;
          if (ds) await write(ds, t.id, t.version, t.value);
          else noSave();
        } catch (err) {
          console.warn(`Could not save ${what}: ${errText(err)}`);
          noSave();
        }
      });
    }
    return writes;
  };
  const queue = (p: SaveTarget, value: V): void => {
    if (pending && (pending.value !== value || pending.id !== p.meta.id)) void flush();
    const now = Date.now(), since = pending?.since ?? now;
    if (pending) clearTimeout(pending.timer);
    const wait = Math.max(0, Math.min(T.voxel.saveDelayMs, since + T.voxel.saveMaxWaitMs - now));
    pending = { id: p.meta.id, version: p.meta.generatorVersion, value, since, timer: setTimeout(() => void flush(), wait) };
  };
  return { queue, flush };
}
