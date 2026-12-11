import { TUNING as T } from '../data/tuning';
import { ChunkBuilder, type BuiltMesh, type VoxelWorld } from './builder';
import { BuildQueue } from './buildQueue';
import type { DigGrids } from './digGrid';
import type { FromWorker, GridEntry, ToWorker } from './workerCore';

export interface WorkerLike {
  postMessage(msg: ToWorker, transfer?: Transferable[]): void;
  onmessage: ((e: { data: FromWorker }) => void) | null;
  onerror: ((e: { message?: string }) => void) | null;
  terminate(): void;
}

export interface ClientOptions {
  /** The planet blob, as saved; the worker decodes its own copy. */
  bytes: Uint8Array;
  world: VoxelWorld;
  digs: DigGrids;
  createWorker?: () => WorkerLike | null;
  /** Worker silence, with requests waiting, before falling back; counted once the worker has decoded the planet. */
  timeoutMs?: number;
  /** Time the worker may take to decode the planet before falling back. */
  initTimeoutMs?: number;
  log?: (message: string) => void;
}

interface Waiter {
  resolve(r: BuiltMesh): void;
  reject(e: Error): void;
}

interface Pending extends Waiter {
  key: string;
  urgent: boolean;
}

const dropped = (key: string): BuiltMesh => ({ key, mesh: null, ms: 0, dropped: true });

export function defaultWorker(): WorkerLike | null {
  try {
    return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;
  } catch {
    return null;
  }
}

/** The main-thread side of meshing: a worker when it can, the main thread when the worker fails or goes silent. */
export class VoxelClient {
  private worker: WorkerLike | null = null;
  private fallback: ChunkBuilder | null = null;
  private readonly pending = new Map<number, Pending>();
  /** Main-thread jobs, urgent first; and the one being built, so drop and dispose can settle it. */
  private readonly local = new BuildQueue<Waiter>();
  private current: { key: string; waiters: Waiter[] } | null = null;
  private localBusy = false;
  private closed = false;
  private nextId = 1;
  private ready = false;
  private started = 0;
  private lastHeard = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly timeoutMs: number;
  private readonly initTimeoutMs: number;
  private readonly log: (m: string) => void;

  constructor(private readonly o: ClientOptions) {
    this.timeoutMs = o.timeoutMs ?? T.voxel.workerTimeoutMs;
    this.initTimeoutMs = o.initTimeoutMs ?? T.voxel.workerInitTimeoutMs;
    this.log = o.log ?? ((m) => console.warn(m));
    const w = (o.createWorker ?? defaultWorker)();
    if (!w) {
      this.fail('a background worker is not available');
      return;
    }
    this.worker = w;
    w.onmessage = (e) => this.heard(e.data);
    w.onerror = (e) => this.fail(`the worker failed: ${e.message ?? 'unknown error'}`);
    this.started = this.lastHeard = performance.now();
    // The worker gets its own copy, moved rather than copied again; the caller keeps the original.
    const bytes = o.bytes.slice();
    w.postMessage({ type: 'init', bytes }, [bytes.buffer]);
    this.sendGrids(o.digs.keys());
    this.timer = setInterval(() => this.watch(), Math.min(T.voxel.watchMs, this.timeoutMs / 2, this.initTimeoutMs / 2));
  }

  get usingWorker(): boolean {
    return this.worker !== null;
  }

  request(key: string, urgent = false): Promise<BuiltMesh> {
    return new Promise<BuiltMesh>((resolve, reject) => {
      if (this.closed) {
        reject(new Error('Voxel client closed'));
        return;
      }
      if (!this.worker) {
        this.runLocal(key, urgent, { resolve, reject });
        return;
      }
      const id = this.nextId++;
      if (!this.pending.size) this.lastHeard = performance.now();
      this.pending.set(id, { key, urgent, resolve, reject });
      this.worker.postMessage({ type: 'build', id, key, urgent });
    });
  }

  /** Copies the named dig grids (or their removal) to the worker; the fallback reads the shared grids directly. */
  sendGrids(keys: Iterable<string>): void {
    if (!this.worker) return;
    const grids: GridEntry[] = [], move: Transferable[] = [];
    for (const key of keys) {
      const c = this.o.digs.chunk(key);
      if (!c) {
        grids.push({ key });
        continue;
      }
      const removal = c.removal.slice(), tool = c.tool.slice();
      grids.push({ key, removal, tool });
      move.push(removal.buffer, tool.buffer);
    }
    if (grids.length) this.worker.postMessage({ type: 'grids', grids }, move);
  }

  /** Forgets a chunk: its cached samples, and every request for it, which is settled as dropped. */
  drop(key: string): void {
    this.worker?.postMessage({ type: 'drop', key });
    this.fallback?.drop(key);
    for (const [id, p] of this.pending)
      if (p.key === key) {
        this.pending.delete(id);
        p.resolve(dropped(key));
      }
    for (const w of this.local.drop(key)) w.resolve(dropped(key));
    if (this.current?.key === key) for (const w of this.current.waiters) w.resolve(dropped(key));
  }

  dispose(): void {
    this.closed = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stopWorker();
    const closed = new Error('Voxel client closed');
    for (const p of this.pending.values()) p.reject(closed);
    this.pending.clear();
    for (const w of this.local.clear()) w.reject(closed);
    if (this.current) for (const w of this.current.waiters) w.reject(closed);
    this.fallback = null;
  }

  private watch(): void {
    if (!this.worker) return;
    const now = performance.now();
    if (!this.ready) {
      if (now - this.started > this.initTimeoutMs) this.fail(`the worker did not load the planet within ${this.initTimeoutMs} ms`);
    } else if (this.pending.size && now - this.lastHeard > this.timeoutMs) this.fail(`the worker timed out after ${this.timeoutMs} ms`);
  }

  private heard(m: FromWorker): void {
    this.lastHeard = performance.now();
    if (m.type === 'ready') {
      this.ready = true;
      return;
    }
    if (m.type === 'error' && m.id === undefined) {
      this.fail(m.message);
      return;
    }
    const p = this.pending.get(m.id!);
    if (!p) return;
    this.pending.delete(m.id!);
    if (m.type === 'mesh') p.resolve({ key: m.key, mesh: m.mesh, ms: m.ms });
    else p.reject(new Error(m.message));
  }

  private stopWorker(): void {
    if (!this.worker) return;
    this.worker.onmessage = this.worker.onerror = null;
    this.worker.terminate();
    this.worker = null;
  }

  private fail(reason: string): void {
    if (this.closed) return;
    this.log(`Carvable meshing runs on the main thread: ${reason}.`);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stopWorker();
    const waiting = [...this.pending.values()];
    this.pending.clear();
    for (const p of waiting) this.runLocal(p.key, p.urgent, p);
  }

  private runLocal(key: string, urgent: boolean, w: Waiter): void {
    this.local.add(key, urgent, w);
    this.pump();
  }

  /** Builds the next local job in its own macrotask, so the main thread keeps drawing frames while it meshes. */
  private pump(): void {
    if (this.localBusy || this.closed || !this.local.length) return;
    this.localBusy = true;
    setTimeout(() => {
      const job = this.closed ? undefined : this.local.next();
      if (!job) {
        this.localBusy = false;
        return;
      }
      this.fallback ??= new ChunkBuilder(this.o.world, this.o.digs);
      this.current = job;
      this.fallback
        .build(job.key)
        .then(
          (r) => job.waiters.forEach((x) => x.resolve(r)),
          (e: Error) => job.waiters.forEach((x) => x.reject(e)),
        )
        .finally(() => {
          this.current = null;
          this.localBusy = false;
          this.pump();
        });
    }, 0);
  }
}
