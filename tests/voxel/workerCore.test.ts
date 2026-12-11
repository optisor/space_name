import { describe, expect, it } from 'vitest';
import type { VoxelWorld } from '../../src/voxel/builder';
import { WorkerCore, type FromWorker } from '../../src/voxel/workerCore';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();

function setup() {
  const vol = new FakeVolume(heights);
  const world: VoxelWorld = { heights, volume: vol, seed: SEED, typeId: 'moon', glint: [] };
  const posts: FromWorker[] = [];
  const core = new WorkerCore((m) => posts.push(m), async () => world);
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

  it('forgets a dropped job and applies dig grids in order', async () => {
    const { core, posts } = setup();
    core.handle({ type: 'grids', grids: [{ key: '1,1,1', removal: new Uint8Array(32768).fill(255), tool: new Uint8Array(32768).fill(1) }] });
    core.handle({ type: 'build', id: 1, key: '2,1,2', urgent: false });
    core.handle({ type: 'drop', key: '2,1,2' });
    core.handle({ type: 'build', id: 2, key: '1,1,1', urgent: true });
    await core.run();
    const m = meshes(posts);
    expect(m.map((x) => x.id)).toEqual([2]);
    // The chunk is dug out, so its mesh is not the undug one.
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
