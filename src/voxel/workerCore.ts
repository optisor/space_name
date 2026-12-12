import { blobToPlanet } from '../blob/planetBlob';
import { ChunkBuilder, voxelWorld, type VoxelWorld } from './builder';
import { BuildQueue } from './buildQueue';
import { BlockGrids } from './blocks';
import type { MeshData } from './mesher';

export interface GridEntry {
  key: string;
  /** The chunk's block states; absent when its grid was removed (all untouched again). */
  state?: Uint8Array;
}

export type ToWorker =
  | { type: 'init'; bytes: Uint8Array }
  | { type: 'grids'; grids: GridEntry[] }
  | { type: 'build'; id: number; key: string; urgent: boolean }
  | { type: 'drop'; key: string };

export type FromWorker =
  | { type: 'ready' }
  | { type: 'mesh'; id: number; key: string; mesh: MeshData | null; ms: number }
  | { type: 'error'; id?: number; message: string };

export type Post = (m: FromWorker, transfer?: Transferable[]) => void;

const say = (err: unknown) => (err instanceof Error ? err.message : String(err));

const transfers = (m: MeshData | null): Transferable[] =>
  m ? [m.positions.buffer, m.normals.buffer, m.index.buffer, m.weights0.buffer, m.weights1.buffer, m.under.buffer, m.cut.buffer, m.glint.buffer] : [];

const copyMesh = (m: MeshData | null): MeshData | null =>
  m && {
    positions: m.positions.slice(), normals: m.normals.slice(), index: m.index.slice(), weights0: m.weights0.slice(), weights1: m.weights1.slice(),
    under: m.under.slice(), cut: m.cut.slice(), glint: m.glint.slice(), slots: [...m.slots],
  };

/**
 * The worker's message handling, apart from the worker scope so it runs in tests: it keeps its own planet and block
 * grids, and builds one queued chunk at a time. A dropped job is forgotten silently; the client settles its requests.
 */
export class WorkerCore {
  private readonly blocks = new BlockGrids();
  private builder: ChunkBuilder | null = null;
  private ready: Promise<void> = Promise.resolve();
  private readonly queue = new BuildQueue<number>();
  private runner: Promise<void> | null = null;

  constructor(
    private readonly post: Post,
    private readonly decode: (bytes: Uint8Array) => Promise<VoxelWorld> = async (b) => voxelWorld(await blobToPlanet(b)),
    /**
     * Lets queued messages in before the next job is picked. A build with its tiles loaded awaits only microtasks, so
     * without this no message is handled until the queue is empty, and urgent jobs and repeated asks never reorder or
     * join. The worker passes a MessageChannel yield (nested timeouts are clamped to 4 ms).
     */
    private readonly pause: () => Promise<void> = () => new Promise((r) => setTimeout(r, 0)),
  ) {}

  /** Grids arrive before the urgent build that needs them, because messages are handled in order. */
  handle(msg: ToWorker): void {
    switch (msg.type) {
      case 'init':
        this.ready = this.decode(msg.bytes).then(
          (world) => {
            this.builder = new ChunkBuilder(world, this.blocks);
            this.post({ type: 'ready' });
          },
          (err) => this.post({ type: 'error', message: `the planet did not load in the worker: ${say(err)}` }),
        );
        break;
      case 'grids':
        for (const g of msg.grids) {
          if (g.state) this.blocks.put(g.key, g.state);
          else this.blocks.delete(g.key);
        }
        break;
      case 'build':
        this.queue.add(msg.key, msg.urgent, msg.id);
        void this.run();
        break;
      case 'drop':
        this.builder?.drop(msg.key);
        this.queue.drop(msg.key);
        break;
    }
  }

  /** Builds queued jobs one at a time; resolves once the queue is empty. */
  run(): Promise<void> {
    this.runner ??= this.loop().finally(() => {
      this.runner = null;
      if (this.queue.length && this.builder) void this.run();
    });
    return this.runner;
  }

  private async loop(): Promise<void> {
    await this.ready;
    while (this.builder) {
      await this.pause();
      const job = this.queue.next();
      if (!job || !this.builder) break;
      try {
        const r = await this.builder.build(job.key);
        // One build answers every request queued for the chunk. Transferring a mesh detaches its buffers, so each
        // earlier answer gets a copy and the original goes to the last one, after every copy has been made.
        const last = job.waiters.length - 1;
        job.waiters.forEach((id, n) => {
          const mesh = n === last ? r.mesh : copyMesh(r.mesh);
          this.post({ type: 'mesh', id, key: job.key, mesh, ms: r.ms }, transfers(mesh));
        });
      } catch (err) {
        for (const id of job.waiters) this.post({ type: 'error', id, message: say(err) });
      }
    }
  }
}
