import { describe, expect, it } from 'vitest';
import { DigGrids } from '../../src/voxel/digGrid';
import { DigStore, MemoryKv, openIdbKv } from '../../src/voxel/store';
import { firstDiff } from '../helpers';

function dug(): DigGrids {
  const d = new DigGrids();
  for (let x = 24; x < 30; x++) d.raise(x, 40, 40, 200, 1);
  d.raise(-5, 3, 70, 255, 2);
  return d;
}

describe('dig store', () => {
  it('saves and loads dig grids per planet and version', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('storm-1', 7, d, d.keys());
    await store.save('storm-10', 7, new DigGrids(), []);
    const back = await store.load('storm-1', 7);
    expect(back.stale).toBe(0);
    expect(back.grids.keys().sort()).toEqual(d.keys().sort());
    for (const k of d.keys()) {
      expect(firstDiff(back.grids.chunk(k)!.removal, d.chunk(k)!.removal)).toBe(-1);
      expect(firstDiff(back.grids.chunk(k)!.tool, d.chunk(k)!.tool)).toBe(-1);
    }
    expect((await store.load('storm-10', 7)).grids.size).toBe(0);
    expect(await kv.keys('storm-1/')).toContain(DigStore.key('storm-1', 7, '0,1,1'));
  });

  it('removes a chunk that has no dig grid any more', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('moon-3', 7, d, d.keys());
    d.delete('0,1,1');
    await store.save('moon-3', 7, d, ['0,1,1']);
    expect((await store.load('moon-3', 7)).grids.keys()).toEqual(['-1,0,2']);
  });

  it('sets aside digs saved under another generator version, and clears them on request', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('ice-9', 6, d, d.keys());
    const now = await store.load('ice-9', 7);
    expect(now.grids.size).toBe(0);
    expect(now.stale).toBe(2);
    expect(await store.clearStale('ice-9', 7)).toBe(2);
    expect((await store.load('ice-9', 7)).stale).toBe(0);
  });

  it('skips damaged entries and loads the rest', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('giant-2', 7, d, d.keys());
    await kv.put(DigStore.key('giant-2', 7, '5,5,5'), new Uint8Array([9, 1, 2]));
    const back = await store.load('giant-2', 7);
    expect(back.corrupt).toEqual([DigStore.key('giant-2', 7, '5,5,5')]);
    expect(back.grids.size).toBe(2);
  });

  it('has no IndexedDB backend where the browser has none', async () => {
    expect(await openIdbKv('test-digs')).toBeNull();
  });
});
