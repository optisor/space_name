import { describe, expect, it } from 'vitest';
import { GRANITE } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { BlockDamage } from '../../src/voxel/damage';
import { Stock } from '../../src/voxel/stock';
import { DigStore, MemoryKv, openIdbKv } from '../../src/voxel/store';
import { firstDiff } from '../helpers';

function dug(): BlockGrids {
  const b = new BlockGrids();
  for (let x = 24; x < 30; x++) b.set(x, 40, 40, BROKEN);
  b.set(-5, 3, 70, placedState(GRANITE));
  return b;
}

describe('dig store', () => {
  it('saves and loads block grids per planet and version, under the block format marker', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('storm-1', 7, b, b.keys());
    await store.save('storm-10', 7, new BlockGrids(), []);
    const back = await store.load('storm-1', 7);
    expect(back.stale).toBe(0);
    expect(back.grids.keys().sort()).toEqual(b.keys().sort());
    for (const k of b.keys()) expect(firstDiff(back.grids.chunk(k)!, b.chunk(k)!)).toBe(-1);
    expect((await store.load('storm-10', 7)).grids.size).toBe(0);
    expect(DigStore.key('storm-1', 7, '0,1,1')).toBe('storm-1/7/blocks/0,1,1');
    expect(await kv.keys('storm-1/')).toContain(DigStore.key('storm-1', 7, '0,1,1'));
  });

  it('removes a chunk that has no block grid any more', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('moon-3', 7, b, b.keys());
    b.delete('0,1,1');
    await store.save('moon-3', 7, b, ['0,1,1']);
    expect((await store.load('moon-3', 7)).grids.keys()).toEqual(['-1,0,2']);
  });

  it('sets aside digs of another generator version and smooth-carving digs, and clears them on request', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('ice-9', 6, b, b.keys());
    // A smooth-carving dig grid: no format marker in its key, format byte 1.
    await kv.put('ice-9/7/0,1,1', new Uint8Array([1, 0, 0, 0, 0]));
    const now = await store.load('ice-9', 7);
    expect(now.grids.size).toBe(0);
    expect(now.stale).toBe(3);
    expect(now.corrupt).toEqual([]);
    expect(await store.clearStale('ice-9', 7)).toBe(3);
    expect((await store.load('ice-9', 7)).stale).toBe(0);
  });

  it('skips damaged entries and loads the rest', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('giant-2', 7, b, b.keys());
    await kv.put(DigStore.key('giant-2', 7, '5,5,5'), new Uint8Array([9, 1, 2]));
    const back = await store.load('giant-2', 7);
    expect(back.corrupt).toEqual([DigStore.key('giant-2', 7, '5,5,5')]);
    expect(back.grids.size).toBe(2);
  });

  it('keeps the stock under the planet id, apart from its chunks', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('moon-1', 7, b, b.keys());
    expect((await store.loadStock('moon-1')).materials()).toEqual([]);
    const s = new Stock();
    s.addBlocks(GRANITE, 4);
    s.ore[1] = 2.5;
    await store.saveStock('moon-1', s);
    const back = await store.loadStock('moon-1');
    expect(back.count(GRANITE)).toBe(4);
    expect(back.ore[1]).toBe(2.5);
    expect((await store.load('moon-1', 7)).stale).toBe(0);
    await kv.put(DigStore.stockKey('moon-1'), new Uint8Array([1, 2, 3]));
    expect((await store.loadStock('moon-1')).materials()).toEqual([]);
  });

  it('keeps the stock and current block grids when stale digs are cleared', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug(), s = new Stock();
    s.addBlocks(GRANITE, 2);
    await store.saveStock('rock-4', s);
    await store.save('rock-4', 7, b, b.keys());
    await kv.put('rock-4/7/0,1,1', new Uint8Array([1, 0, 0, 0, 0]));
    expect(await store.clearStale('rock-4', 7)).toBe(1);
    expect(await kv.get('rock-4/7/0,1,1')).toBeUndefined();
    expect((await store.loadStock('rock-4')).count(GRANITE)).toBe(2);
    expect((await store.load('rock-4', 7)).grids.size).toBe(2);
  });

  it('keeps block damage per planet under a key without a slash, and drops it under another generator version', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = new BlockDamage();
    expect((await store.loadDamage('storm-2', 7)).size).toBe(0);
    d.add({ x: 3, y: -4, z: 5 }, 40);
    await store.saveDamage('storm-2', 7, d);
    expect(DigStore.damageKey('storm-2')).toBe('storm-2#damage');
    expect(DigStore.damageKey('storm-2')).not.toContain('/');
    expect(await kv.get('storm-2#damage')).toBeDefined();
    expect((await store.loadDamage('storm-2', 7)).get({ x: 3, y: -4, z: 5 })).toBe(40);
    expect((await store.loadDamage('storm-2', 8)).size).toBe(0);
    expect((await store.load('storm-2', 7)).stale).toBe(0);
    await kv.put(DigStore.damageKey('storm-2'), new Uint8Array([7, 7]));
    expect((await store.loadDamage('storm-2', 7)).size).toBe(0);
  });

  it('keeps block damage when stale digs are cleared', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = new BlockDamage();
    d.add({ x: 1, y: 2, z: 3 }, 9);
    await store.saveDamage('rock-5', 7, d);
    await kv.put('rock-5/6/blocks/0,1,1', new Uint8Array([2, 0, 0]));
    expect(await store.clearStale('rock-5', 7)).toBe(1);
    expect((await store.loadDamage('rock-5', 7)).get({ x: 1, y: 2, z: 3 })).toBe(9);
  });

  it('has no IndexedDB backend where the browser has none', async () => {
    expect(await openIdbKv('test-digs')).toBeNull();
  });
});
