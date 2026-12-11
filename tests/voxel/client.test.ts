import { describe, expect, it } from 'vitest';
import { ChunkBuilder, type VoxelWorld } from '../../src/voxel/builder';
import { VoxelClient, type WorkerLike } from '../../src/voxel/client';
import { DigGrids } from '../../src/voxel/digGrid';
import type { FromWorker, ToWorker } from '../../src/voxel/worker';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const world: VoxelWorld = { heights, volume: new FakeVolume(heights), seed: SEED, typeId: 'moon', glint: [] };
const bytes = new Uint8Array([1, 2, 3]);

class StubWorker implements WorkerLike {
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror: ((e: { message?: string }) => void) | null = null;
  sent: ToWorker[] = [];
  terminated = false;
  constructor(private mode: 'answer' | 'fail' | 'silent') {}
  postMessage(msg: ToWorker): void {
    this.sent.push(msg);
    queueMicrotask(() => {
      if (this.mode === 'silent') return;
      if (msg.type === 'init') this.onmessage?.({ data: { type: 'ready' } });
      if (msg.type === 'build') {
        if (this.mode === 'fail') this.onerror?.({ message: 'boom' });
        else this.onmessage?.({ data: { type: 'mesh', id: msg.id, key: msg.key, mesh: null, ms: 1 } });
      }
    });
  }
  terminate(): void {
    this.terminated = true;
  }
}

describe('voxel client', () => {
  it('builds in the worker when it answers', async () => {
    const w = new StubWorker('answer');
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => w, log: () => {} });
    expect(await c.request('1,1,1', true)).toEqual({ key: '1,1,1', mesh: null, ms: 1 });
    expect(c.usingWorker).toBe(true);
    expect(w.sent.map((m) => m.type)).toEqual(['init', 'build']);
    expect(w.sent[1]).toMatchObject({ urgent: true });
    c.dispose();
  });

  it('sends changed dig grids to the worker', () => {
    const w = new StubWorker('answer');
    const digs = new DigGrids();
    digs.raise(40, 40, 40, 255, 1);
    const c = new VoxelClient({ bytes, world, digs, createWorker: () => w, log: () => {} });
    c.sendGrids(['1,1,1', '9,9,9']);
    const g = w.sent.filter((m) => m.type === 'grids').pop() as Extract<ToWorker, { type: 'grids' }>;
    expect(g.grids[0].key).toBe('1,1,1');
    expect(g.grids[0].removal!.length).toBe(32768);
    expect(g.grids[1]).toEqual({ key: '9,9,9' });
    c.dispose();
  });

  it('falls back to the main thread when the worker fails, and says why', async () => {
    const logs: string[] = [];
    const w = new StubWorker('fail');
    const digs = new DigGrids();
    const c = new VoxelClient({ bytes, world, digs, createWorker: () => w, log: (m) => logs.push(m) });
    const r = await c.request('1,1,1');
    expect(c.usingWorker).toBe(false);
    expect(w.terminated).toBe(true);
    expect(logs.join(' ')).toMatch(/boom/);
    expect(r.mesh!.positions).toEqual((await new ChunkBuilder(world, digs).build('1,1,1')).mesh!.positions);
  });

  it('falls back when the worker goes silent', async () => {
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => new StubWorker('silent'), timeoutMs: 30, log: (m) => logs.push(m) });
    expect((await c.request('1,1,1')).mesh).not.toBeNull();
    expect(logs.join(' ')).toMatch(/timed out/);
  });

  it('falls back at once when there is no worker', async () => {
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => null, log: (m) => logs.push(m) });
    expect(c.usingWorker).toBe(false);
    expect((await c.request('1,4,1')).mesh).toBeNull();
    expect(logs.join(' ')).toMatch(/not available/);
  });
});
