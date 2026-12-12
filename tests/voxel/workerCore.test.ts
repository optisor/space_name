import { describe, expect, it } from 'vitest';
import type { VoxelWorld } from '../../src/voxel/builder';
import { BROKEN } from '../../src/voxel/blocks';
import { WorkerCore, type FromWorker } from '../../src/voxel/workerCore';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();

function setup(pause?: () => Promise<void>) {
  const vol = new FakeVolume(heights);
  const world: VoxelWorld = { heights, volume: vol, seed: SEED, typeId: 'moon', glint: [] };
  const posts: FromWorker[] = [];
  const core = new WorkerCore((m) => posts.push(m), async () => world, pause);
  core.handle({ type: 'init', bytes: new Uint8Array(0) });
  return { core, posts, vol };
}

const meshes = (posts: FromWorker[]) => posts.filter((m): m is Extract<FromWorker, { type: 'mesh' }> => m.type === 'mesh');

describe('worker core', () => {
  it('builds urgent chunks first, oldest first, then the rest in order', async () => {
    const { core, posts } = setup();
    core.handle({ type: 'build', id: 1, key: '1,1,1', urgent: false });
    core.handle({ type: 'build', id: 2, key: '2,1,2', urgent: false });
    core.handle({ type: 'build', id: 3, key: '1,1,2', urgent: true });
    core.handle({ type: 'build', id: 4, key: '2,1,1', urgent: true });
    await core.run();
    expect(posts[0]).toEqual({ type: 'ready' });
    expect(meshes(posts).map((m) => m.id)).toEqual([3, 4, 1, 2]);
  });

  it('builds a chunk once when it is asked for both normally and urgently, and answers both', async () => {
    const { core, posts, vol } = setup();
    core.handle({ type: 'build', id: 1, key: '2,1,2', urgent: false });
    core.handle({ type: 'build', id: 2, key: '1,1,1', urgent: false });
    core.handle({ type: 'build', id: 3, key: '1,1,1', urgent: true });
    await core.run();
    const m = meshes(posts);
    expect(m.map((x) => x.id)).toEqual([2, 3, 1]);
    expect(vol.loads.length).toBe(2);
    expect(m[1].mesh!.positions).not.toBe(m[0].mesh!.positions);
    expect(m[1].mesh!.positions).toEqual(m[0].mesh!.positions);
  });

  it('lets messages in between builds: an urgent ask that arrives during a build goes next', async () => {
    // The first job is picked at once; later picks yield, as the worker's message-channel pause does.
    let picks = 0;
    const { core, posts } = setup(() => (picks++ ? new Promise((r) => setTimeout(r, 0)) : Promise.resolve()));
    const later = (f: () => void) => setTimeout(f, 0);
    core.handle({ type: 'build', id: 1, key: '1,1,1', urgent: false });
    // Each arrives as its own message while the first build runs.
    later(() => core.handle({ type: 'build', id: 2, key: '2,1,2', urgent: false }));
    later(() => core.handle({ type: 'build', id: 3, key: '1,1,2', urgent: true }));
    await core.run();
    await new Promise((r) => setTimeout(r, 20));
    await core.run();
    expect(meshes(posts).map((m) => m.id)).toEqual([1, 3, 2]);
  });

  it('joins repeated urgent asks that arrive during a build into one build with two answers', async () => {
    let picks = 0;
    const { core, posts, vol } = setup(() => (picks++ ? new Promise((r) => setTimeout(r, 0)) : Promise.resolve()));
    core.handle({ type: 'build', id: 1, key: '2,1,2', urgent: false });
    setTimeout(() => core.handle({ type: 'build', id: 2, key: '1,1,1', urgent: true }), 0);
    setTimeout(() => core.handle({ type: 'build', id: 3, key: '1,1,1', urgent: true }), 0);
    await core.run();
    await new Promise((r) => setTimeout(r, 20));
    await core.run();
    expect(meshes(posts).map((m) => m.id)).toEqual([1, 2, 3]);
    expect(vol.loads.length).toBe(2);
  });

  it('hands every waiter of one build its own intact mesh when posting detaches the buffers', async () => {
    const vol = new FakeVolume(heights);
    const world: VoxelWorld = { heights, volume: vol, seed: SEED, typeId: 'moon', glint: [] };
    const posts: FromWorker[] = [];
    // Imitates postMessage with a transfer list: the receiver gets the data, the sender's buffers are detached.
    const post = (m: FromWorker, transfer: Transferable[] = []) => {
      posts.push(structuredClone(m, { transfer }));
    };
    const core = new WorkerCore(post, async () => world);
    core.handle({ type: 'init', bytes: new Uint8Array(0) });
    core.handle({ type: 'build', id: 1, key: '1,1,1', urgent: false });
    core.handle({ type: 'build', id: 2, key: '1,1,1', urgent: false });
    await core.run();
    expect(posts.filter((m) => m.type === 'error')).toEqual([]);
    const m = meshes(posts);
    expect(m.map((x) => x.id)).toEqual([1, 2]);
    expect(m[0].mesh!.positions.length).toBeGreaterThan(0);
    expect(m[1].mesh).toEqual(m[0].mesh);
  });

  it('forgets a dropped job and applies block grids in order', async () => {
    const { core, posts } = setup();
    core.handle({ type: 'grids', grids: [{ key: '1,1,1', state: new Uint8Array(32768).fill(BROKEN) }] });
    core.handle({ type: 'build', id: 1, key: '2,1,2', urgent: false });
    core.handle({ type: 'drop', key: '2,1,2' });
    core.handle({ type: 'build', id: 2, key: '1,1,1', urgent: true });
    await core.run();
    const m = meshes(posts);
    expect(m.map((x) => x.id)).toEqual([2]);
    // Every block of the chunk is broken, so its mesh is not the untouched one.
    const plain = setup();
    plain.core.handle({ type: 'build', id: 1, key: '1,1,1', urgent: true });
    await plain.core.run();
    expect(m[0].mesh?.positions).not.toEqual(meshes(plain.posts)[0].mesh!.positions);
  });

  it('says when the planet does not load', async () => {
    const posts: FromWorker[] = [];
    const core = new WorkerCore((m) => posts.push(m), async () => {
      throw new Error('bad blob');
    });
    core.handle({ type: 'init', bytes: new Uint8Array(0) });
    await core.run();
    expect(posts).toEqual([{ type: 'error', message: 'the planet did not load in the worker: bad blob' }]);
  });
});
