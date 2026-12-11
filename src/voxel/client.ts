import { TUNING as T } from '../data/tuning';
import { ChunkBuilder, type BuiltMesh, type VoxelWorld } from './builder';
import type { DigGrids } from './digGrid';
import type { FromWorker, GridEntry, ToWorker } from './worker';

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
  timeoutMs?: number;
  log?: (message: string) => void;
}

interface Pending {
  key: string;
  urgent: boolean;
  resolve(r: BuiltMesh): void;
  reject(e: Error): void;
}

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
  private nextId = 1;
  private lastHeard = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly timeoutMs: number;
  private readonly log: (m: string) => void;
  private local: Promise<void> = Promise.resolve();

  constructor(private readonly o: ClientOptions) {
    this.timeoutMs = o.timeoutMs ?? T.voxel.workerTimeoutMs;
    this.log = o.log ?? ((m) => console.warn(m));
    const w = (o.createWorker ?? defaultWorker)();
    if (!w) {
      this.fail('a background worker is not available');
      return;
    }
    this.worker = w;
    w.onmessage = (e) => this.heard(e.data);
    w.onerror = (e) => this.fail(`the worker failed: ${e.message ?? 'unknown error'}`);
    this.lastHeard = performance.now();
    w.postMessage({ type: 'init', bytes: o.bytes.slice() });
    this.sendGrids(o.digs.keys());
    this.timer = setInterval(() => {
      if (this.worker && this.pending.size && performance.now() - this.lastHeard > this.timeoutMs) this.fail(`the worker timed out after ${this.timeoutMs} ms`);
    }, Math.min(1000, this.timeoutMs / 2));
  }

  get usingWorker(): boolean {
    return this.worker !== null;
  }

  request(key: string, urgent = false): Promise<BuiltMesh> {
    return new Promise<BuiltMesh>((resolve, reject) => {
      const p: Pending = { key, urgent, resolve, reject };
      if (!this.worker) {
        this.runLocal(p);
        return;
      }
      const id = this.nextId++;
      if (!this.pending.size) this.lastHeard = performance.now();
      this.pending.set(id, p);
      this.worker.postMessage({ type: 'build', id, key, urgent });
    });
  }

  /** Copies the named dig grids (or their removal) to the worker; the fallback reads the shared grids directly. */
  sendGrids(keys: Iterable<string>): void {
    if (!this.worker) return;
    const grids: GridEntry[] = [];
    for (const key of keys) {
      const c = this.o.digs.chunk(key);
      grids.push(c ? { key, removal: c.removal.slice(), tool: c.tool.slice() } : { key });
    }
    if (grids.length) this.worker.postMessage({ type: 'grids', grids });
  }

  /** Forgets a chunk: its cached samples, and any non-urgent request for it (settled with no mesh). */
  drop(key: string): void {
    this.worker?.postMessage({ type: 'drop', key });
    this.fallback?.drop(key);
    for (const [id, p] of this.pending)
      if (p.key === key && !p.urgent) {
        this.pending.delete(id);
        p.resolve({ key, mesh: null, ms: 0 });
      }
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.worker?.terminate();
    this.worker = null;
    for (const p of this.pending.values()) p.reject(new Error('Voxel client closed'));
    this.pending.clear();
  }

  private heard(m: FromWorker): void {
    this.lastHeard = performance.now();
    if (m.type === 'ready') return;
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

  private fail(reason: string): void {
    this.log(`Carvable meshing runs on the main thread: ${reason}.`);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.worker?.terminate();
    this.worker = null;
    const waiting = [...this.pending.values()];
    this.pending.clear();
    for (const p of waiting) this.runLocal(p);
  }

  private runLocal(p: Pending): void {
    this.fallback ??= new ChunkBuilder(this.o.world, this.o.digs);
    const b = this.fallback;
    // One chunk per macrotask, so the main thread keeps drawing frames while it meshes.
    this.local = this.local.then(
      () =>
        new Promise<void>((done) =>
          setTimeout(() => {
            b.build(p.key).then(p.resolve, p.reject).finally(done);
          }, 0),
        ),
    );
  }
}
