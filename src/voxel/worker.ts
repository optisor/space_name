import { blobToPlanet } from '../blob/planetBlob';
import { ChunkBuilder, voxelWorld } from './builder';
import { DigGrids } from './digGrid';
import type { MeshData } from './mesher';

export interface GridEntry {
  key: string;
  /** Absent when the chunk's dig grid was removed. */
  removal?: Uint8Array;
  tool?: Uint8Array;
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

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage(m: FromWorker, transfer?: Transferable[]): void;
};
const digs = new DigGrids();
let builder: ChunkBuilder | null = null;
let ready: Promise<void> = Promise.resolve();
const queue: { id: number; key: string }[] = [];
let running = false;
const say = (err: unknown) => (err instanceof Error ? err.message : String(err));

const transfers = (m: MeshData | null): Transferable[] =>
  m ? [m.positions.buffer, m.normals.buffer, m.index.buffer, m.weights0.buffer, m.weights1.buffer, m.under.buffer, m.cut.buffer, m.glint.buffer] : [];

async function run(): Promise<void> {
  if (running) return;
  running = true;
  try {
    await ready;
    while (queue.length && builder) {
      const job = queue.shift()!;
      try {
        const r = await builder.build(job.key);
        scope.postMessage({ type: 'mesh', id: job.id, key: job.key, mesh: r.mesh, ms: r.ms }, transfers(r.mesh));
      } catch (err) {
        scope.postMessage({ type: 'error', id: job.id, message: say(err) });
      }
    }
  } finally {
    running = false;
  }
}

scope.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case 'init':
      ready = blobToPlanet(msg.bytes).then(
        (p) => {
          builder = new ChunkBuilder(voxelWorld(p), digs);
          scope.postMessage({ type: 'ready' });
        },
        (err) => scope.postMessage({ type: 'error', message: `the planet did not load in the worker: ${say(err)}` }),
      );
      break;
    case 'grids':
      for (const g of msg.grids) {
        if (g.removal && g.tool) digs.put(g.key, { removal: g.removal, tool: g.tool });
        else digs.delete(g.key);
      }
      break;
    case 'build':
      if (msg.urgent) queue.unshift({ id: msg.id, key: msg.key });
      else queue.push({ id: msg.id, key: msg.key });
      void run();
      break;
    case 'drop':
      builder?.drop(msg.key);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].key === msg.key) queue.splice(i, 1);
      break;
  }
};
