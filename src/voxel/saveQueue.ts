import type { BlockGrids } from './blocks';
import type { DigStore } from './store';

export interface SaveQueueOptions {
  /** Quiet time after a cut before the changed grids are written. */
  delayMs: number;
  /** The longest a changed grid waits while cuts keep coming. */
  maxWaitMs: number;
  /** Failed writes are put back and tried again this many times, then reported. */
  retries?: number;
  /** Called when the store is missing, or a write kept failing. */
  onNoSave: (err?: unknown) => void;
}

interface Target {
  id: string;
  version: number;
  blocks: BlockGrids;
  keys: Set<string>;
  since: number;
  timer: ReturnType<typeof setTimeout> | null;
  fails: number;
}

/** Collects changed chunk keys and writes them one flush after another; failed writes are queued again. */
export class SaveQueue {
  private target: Target | null = null;
  private chain: Promise<void> = Promise.resolve();
  /** Callers of drain() waiting for an armed write to start. */
  private wake: (() => void)[] = [];

  constructor(private readonly store: Promise<DigStore | null>, private readonly opt: SaveQueueOptions) {}

  queue(id: string, version: number, blocks: BlockGrids, keys: Iterable<string>): void {
    let t = this.target;
    if (!t || t.blocks !== blocks) {
      if (t) void this.flushTarget(t);
      t = this.target = { id, version, blocks, keys: new Set(), since: 0, timer: null, fails: 0 };
    }
    const before = t.keys.size;
    for (const k of keys) t.keys.add(k);
    if (!t.keys.size) return;
    if (!before) t.since = Date.now();
    this.arm(t, this.opt.delayMs);
  }

  /** Writes whatever is queued now. Resolves when it and every earlier flush are done. */
  flush(): Promise<void> {
    return this.target ? this.flushTarget(this.target) : this.chain;
  }

  /** Resolves when every flush started so far is done. */
  idle(): Promise<void> {
    return this.chain;
  }

  /**
   * Resolves once nothing is waiting to be written and every write has landed or given up. Grids put back by a failed
   * write are written when their backoff timer fires, not at once, so a failing store is not retried back to back.
   */
  async drain(): Promise<void> {
    for (;;) {
      await this.chain;
      const t = this.target;
      if (!t || !t.keys.size) return;
      if (!t.timer) {
        await this.flushTarget(t);
        continue;
      }
      await new Promise<void>((r) => this.wake.push(r));
    }
  }

  /** Changed grids waiting for a write (put back after a failed one, or queued since the last flush). */
  pending(): number {
    return this.target?.keys.size ?? 0;
  }

  /** Reports a missing store or a write that kept failing; a throwing callback must not wedge the write chain. */
  private noSave(err?: unknown): void {
    try {
      this.opt.onNoSave(err);
    } catch (e) {
      console.warn('SaveQueue: onNoSave threw', e);
    }
  }

  private arm(t: Target, delay: number): void {
    if (t.timer) clearTimeout(t.timer);
    const wait = Math.max(0, Math.min(delay, t.since + this.opt.maxWaitMs - Date.now()));
    t.timer = setTimeout(() => void this.flushTarget(t), wait);
  }

  private flushTarget(t: Target): Promise<void> {
    if (t.timer) clearTimeout(t.timer);
    t.timer = null;
    const keys = [...t.keys];
    t.keys = new Set();
    if (keys.length) this.chain = this.chain.then(() => this.write(t, keys));
    for (const w of this.wake.splice(0)) w();
    return this.chain;
  }

  private async write(t: Target, keys: string[]): Promise<void> {
    const ds = await this.store;
    if (!ds) return this.noSave();
    try {
      await ds.save(t.id, t.version, t.blocks, keys);
      t.fails = 0;
    } catch (err) {
      if (++t.fails > (this.opt.retries ?? 3)) {
        t.fails = 0;
        this.noSave(err);
        return;
      }
      if (!t.keys.size) t.since = Date.now();
      for (const k of keys) t.keys.add(k);
      this.arm(t, this.opt.delayMs * 2 ** t.fails);
    }
  }
}
