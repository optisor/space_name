import { describe, expect, it } from 'vitest';
import { ChunkBuilder, type VoxelWorld } from '../../src/voxel/builder';
import { VoxelClient, type WorkerLike } from '../../src/voxel/client';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import type { FromWorker, ToWorker } from '../../src/voxel/worker';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const world: VoxelWorld = { heights, volume: new FakeVolume(heights), seed: SEED, typeId: 'moon', glint: [] };
const bytes = new Uint8Array([1, 2, 3]);

/**
 * answer: ready, then a mesh for every build; fail: a worker error on the first build; silent: ready, then never answers
 * a build; mute: never says anything; reject: ready, then an error reply for every build; broken: the planet fails to load.
 */
class StubWorker implements WorkerLike {
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror: ((e: { message?: string }) => void) | null = null;
  sent: ToWorker[] = [];
  moved: Transferable[][] = [];
  terminated = false;
  constructor(private mode: 'answer' | 'fail' | 'silent' | 'mute' | 'reject' | 'broken') {}
  postMessage(msg: ToWorker, transfer: Transferable[] = []): void {
    this.sent.push(msg);
    this.moved.push(transfer);
    queueMicrotask(() => {
      if (this.mode === 'mute') return;
      if (msg.type === 'init') this.onmessage?.({ data: this.mode === 'broken' ? { type: 'error', message: 'bad blob' } : { type: 'ready' } });
      if (msg.type === 'build') {
        if (this.mode === 'fail') this.onerror?.({ message: 'boom' });
        else if (this.mode === 'reject') this.onmessage?.({ data: { type: 'error', id: msg.id, message: 'no such chunk' } });
        else if (this.mode === 'answer') this.onmessage?.({ data: { type: 'mesh', id: msg.id, key: msg.key, mesh: null, ms: 1 } });
      }
    });
  }
  terminate(): void {
    this.terminated = true;
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('voxel client', () => {
  it('builds in the worker when it answers', async () => {
    const w = new StubWorker('answer');
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => w, log: () => {} });
    expect(await c.request('1,1,1', true)).toEqual({ key: '1,1,1', mesh: null, ms: 1 });
    expect(c.usingWorker).toBe(true);
    expect(w.sent.map((m) => m.type)).toEqual(['init', 'build']);
    expect(w.sent[1]).toMatchObject({ urgent: true });
    c.dispose();
  });

  it('sends changed dig grids to the worker', () => {
    const w = new StubWorker('answer');
    const blocks = new BlockGrids();
    blocks.set(40, 40, 40, BROKEN);
    const c = new VoxelClient({ bytes, world, blocks, createWorker: () => w, log: () => {} });
    c.sendGrids(['1,1,1', '9,9,9']);
    const g = w.sent.filter((m) => m.type === 'grids').pop() as Extract<ToWorker, { type: 'grids' }>;
    expect(g.grids[0].key).toBe('1,1,1');
    expect(g.grids[0].state!.length).toBe(32768);
    expect(g.grids[1]).toEqual({ key: '9,9,9' });
    c.dispose();
  });

  it('falls back to the main thread when the worker fails, and says why', async () => {
    const logs: string[] = [];
    const w = new StubWorker('fail');
    const blocks = new BlockGrids();
    const c = new VoxelClient({ bytes, world, blocks, createWorker: () => w, log: (m) => logs.push(m) });
    const r = await c.request('1,1,1');
    expect(c.usingWorker).toBe(false);
    expect(w.terminated).toBe(true);
    expect(logs.join(' ')).toMatch(/boom/);
    expect(r.mesh!.positions).toEqual((await new ChunkBuilder(world, blocks).build('1,1,1')).mesh!.positions);
  });

  it('falls back when the worker goes silent after loading the planet', async () => {
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('silent'), timeoutMs: 30, log: (m) => logs.push(m) });
    expect((await c.request('1,1,1')).mesh).not.toBeNull();
    expect(logs.join(' ')).toMatch(/timed out/);
  });

  it('falls back at once when there is no worker', async () => {
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => null, log: (m) => logs.push(m) });
    expect(c.usingWorker).toBe(false);
    expect((await c.request('1,4,1')).mesh).toBeNull();
    expect(logs.join(' ')).toMatch(/not available/);
  });

  it('settles every request for a dropped chunk, urgent included, and keeps the idle worker', async () => {
    const logs: string[] = [];
    const w = new StubWorker('silent');
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => w, timeoutMs: 30, log: (m) => logs.push(m) });
    const urgent = c.request('1,1,1', true), normal = c.request('1,1,1');
    c.drop('1,1,1');
    expect(await urgent).toEqual({ key: '1,1,1', mesh: null, ms: 0, dropped: true });
    expect((await normal).dropped).toBe(true);
    expect(w.sent.at(-1)).toEqual({ type: 'drop', key: '1,1,1' });
    await wait(100);
    expect(c.usingWorker).toBe(true);
    expect(logs).toEqual([]);
    c.dispose();
  });

  it('starts the silence clock only once the worker has loaded the planet, with its own limit for loading', async () => {
    const logs: string[] = [];
    const slow = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('mute'), timeoutMs: 30, log: (m) => logs.push(m) });
    void slow.request('1,1,1').catch(() => {});
    await wait(100);
    expect(slow.usingWorker).toBe(true);
    slow.dispose();
    const stuck = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('mute'), initTimeoutMs: 30, log: (m) => logs.push(m) });
    expect((await stuck.request('1,4,1')).mesh).toBeNull();
    expect(stuck.usingWorker).toBe(false);
    expect(logs.join(' ')).toMatch(/did not load the planet/);
  });

  it('moves its own copies of the blob and the block grids to the worker', () => {
    const w = new StubWorker('answer');
    const blocks = new BlockGrids();
    blocks.set(40, 40, 40, BROKEN);
    const c = new VoxelClient({ bytes, world, blocks, createWorker: () => w, log: () => {} });
    const init = w.sent[0] as Extract<ToWorker, { type: 'init' }>;
    expect(init.bytes).not.toBe(bytes);
    expect([...init.bytes]).toEqual([1, 2, 3]);
    expect(w.moved[0]).toEqual([init.bytes.buffer]);
    const g = (w.sent[1] as Extract<ToWorker, { type: 'grids' }>).grids[0];
    expect(w.moved[1]).toEqual([g.state!.buffer]);
    expect(g.state).not.toBe(blocks.chunk('1,1,1'));
    c.dispose();
  });

  it('rejects a request the worker answers with an error, and stays on the worker', async () => {
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('reject'), log: () => {} });
    await expect(c.request('1,1,1')).rejects.toThrow(/no such chunk/);
    expect(c.usingWorker).toBe(true);
    c.dispose();
  });

  it('falls back when the worker cannot load the planet', async () => {
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('broken'), log: (m) => logs.push(m) });
    expect((await c.request('1,4,1')).mesh).toBeNull();
    expect(c.usingWorker).toBe(false);
    expect(logs.join(' ')).toMatch(/bad blob/);
  });

  it('rejects waiting requests on dispose and refuses new ones', async () => {
    const w = new StubWorker('silent');
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => w, log: () => {} });
    const p = c.request('1,1,1');
    c.dispose();
    await expect(p).rejects.toThrow(/closed/);
    expect(w.terminated).toBe(true);
    await expect(c.request('1,1,1')).rejects.toThrow(/closed/);
  });

  it('on the main thread builds urgent chunks first, settles dropped ones, and stops on dispose', async () => {
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => null, log: () => {} });
    const order: string[] = [];
    const ask = (key: string, urgent = false) => c.request(key, urgent).then((r) => (order.push(key), r));
    const all = [ask('1,4,1'), ask('2,4,2'), ask('1,4,2', true), ask('2,4,1', true)];
    const gone = ask('3,4,3');
    c.drop('3,4,3');
    expect((await gone).dropped).toBe(true);
    await Promise.all(all);
    expect(order).toEqual(['3,4,3', '1,4,2', '2,4,1', '1,4,1', '2,4,2']);
    const late = c.request('1,1,1');
    c.dispose();
    await expect(late).rejects.toThrow(/closed/);
  });
});
