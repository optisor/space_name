import { describe, expect, it, vi } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Gear } from '../../src/game/gear';
import { Mule } from '../../src/game/mule';
import { Oxygen } from '../../src/game/oxygen';
import { ShipAir } from '../../src/game/shipAir';
import type { PlayerRecord } from '../../src/game/save';
import { Cargo } from '../../src/game/cargo';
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
  it('saves every chunk of a flush in one backend call', async () => {
    const kv = new MemoryKv(), write = vi.spyOn(kv, 'write'), ds = new DigStore(kv), d = new BlockGrids();
    d.set(24, 40, 40, BROKEN);
    d.set(-5, 3, 70, BROKEN);
    await ds.save('p', 1, d, d.keys());
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0][0].length).toBe(2);
  });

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

  function player(): PlayerRecord {
    const gear = new Gear();
    return {
      v: 4, pad: 0, x: 1, y: 2, z: 3, yaw: 0.5, pitch: 0, shoulder: false, aboard: true, jet: 0,
      gear, hold: new Cargo(T.gear.holdKg), locker: new Cargo(Infinity), mule: new Mule(0, 0, 0),
      crew: Crew.start(() => gear.newPack()), oxygen: new Oxygen(), chargeSize: T.blockDig.chargeMin, shipAir: ShipAir.full(),
    };
  }

  it('keeps the player record under the planet id and reports a corrupt or missing one', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv);
    expect(DigStore.playerKey('moon-1')).toBe('moon-1#player');
    expect(await store.loadPlayer('moon-1')).toEqual({ record: null, corrupt: false });
    const r = player();
    await store.savePlayer('moon-1', r);
    const back = await store.loadPlayer('moon-1');
    expect(back.corrupt).toBe(false);
    expect(JSON.stringify(back.record)).toBe(JSON.stringify(r));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await kv.put(DigStore.playerKey('moon-1'), new Uint8Array([1, 2, 3]));
      expect(await store.loadPlayer('moon-1')).toEqual({ record: null, corrupt: true });
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('clears everything saved for a planet and leaves other planets, including ones sharing its prefix', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    for (const id of ['moon-1', 'moon-2', 'moon-10']) {
      await store.save(id, 7, b, b.keys());
      await store.save(id, 6, b, b.keys());
      await store.saveStock(id, new Stock());
      await store.saveDamage(id, 7, new BlockDamage());
      await store.savePlayer(id, player());
    }
    await store.clearPlanet('moon-1');
    expect(await kv.keys('moon-1/')).toEqual([]);
    for (const k of ['moon-1#stock', 'moon-1#damage', 'moon-1#player']) expect(await kv.get(k)).toBeUndefined();
    expect((await kv.keys('moon-2')).length).toBe(7);
    expect((await kv.keys('moon-10')).length).toBe(7);
    expect(await kv.get('moon-2#player')).toBeDefined();
    expect(await kv.get('moon-10#stock')).toBeDefined();
    await store.clearPlanet('moon-1');
  });

  it('has no IndexedDB backend where the browser has none', async () => {
    expect(await openIdbKv('test-digs')).toBeNull();
  });
});

describe('runs per landing zone (back and landing design, 3)', () => {
  function record(pad: number, x = 1): PlayerRecord {
    const gear = new Gear();
    return {
      v: 4, pad, x, y: 2, z: 3, yaw: 0, pitch: 0, shoulder: false, aboard: false, jet: 0,
      gear, hold: new Cargo(T.gear.holdKg), locker: new Cargo(Infinity), mule: new Mule(0, 0, 0),
      crew: Crew.start(() => gear.newPack()), oxygen: new Oxygen(), chargeSize: T.blockDig.chargeMin, shipAir: ShipAir.full(),
    };
  }

  it('names a run by planet and zone, apart from the planet and from other zones', () => {
    expect(DigStore.runId('moon-1', 3)).toBe('moon-1@3');
    expect(DigStore.playerKey(DigStore.runId('moon-1', 3))).toBe('moon-1@3#player');
    expect(DigStore.damageKey(DigStore.runId('moon-1', 3))).toBe('moon-1@3#damage');
    expect(DigStore.key(DigStore.runId('moon-1', 3), 7, '0,1,1')).toBe('moon-1@3/7/blocks/0,1,1');
  });

  it("clears one run and leaves the planet's other runs, including ones sharing its prefix", async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    for (const pad of [1, 10]) {
      const run = DigStore.runId('moon-1', pad);
      await store.save(run, 7, b, b.keys());
      await store.saveDamage(run, 7, new BlockDamage());
      await store.savePlayer(run, record(pad));
    }
    await store.clearPlanet(DigStore.runId('moon-1', 1));
    expect(await kv.keys('moon-1@1/')).toEqual([]);
    expect(await kv.get('moon-1@1#player')).toBeUndefined();
    expect(await kv.get('moon-1@1#damage')).toBeUndefined();
    expect((await kv.keys('moon-1@10')).length).toBe(b.keys().length + 2);
  });

  it("lists each zone's saved run with its crew left, and an unreadable one with null", async () => {
    const kv = new MemoryKv(), store = new DigStore(kv);
    await store.savePlayer(DigStore.runId('moon-1', 0), record(0));
    const over = record(2);
    while (over.crew.left > 0) over.crew.die({ x: 0, y: 0, z: 0 });
    await store.savePlayer(DigStore.runId('moon-1', 2), over);
    await kv.put('moon-1@3#player', new Uint8Array([1, 2, 3]));
    // The planet's own old record is not a zone's run, and a zone past the planet's is not read.
    await store.savePlayer('moon-1', record(1));
    await store.savePlayer(DigStore.runId('moon-1', 4), record(4));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(await store.runs('moon-1', 4)).toEqual([
        { pad: 0, crewLeft: T.onFoot.crew },
        { pad: 2, crewLeft: 0 },
        { pad: 3, crewLeft: null },
      ]);
    } finally {
      warn.mockRestore();
    }
    expect(await store.runs('moon-2', 4)).toEqual([]);
  });

  it("moves a planet's old run into the zone it was played at, digs and damage too, once", async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug(), d = new BlockDamage();
    d.add({ x: 1, y: 2, z: 3 }, 9);
    await store.save('moon-1', 7, b, b.keys());
    await store.save('moon-1', 6, b, b.keys());
    await store.saveDamage('moon-1', 7, d);
    await store.saveStock('moon-1', new Stock());
    await store.savePlayer('moon-1', record(2, 42));
    expect(await store.migratePlanet('moon-1', 4)).toBe(2);
    const run = DigStore.runId('moon-1', 2);
    expect((await store.loadPlayer(run)).record?.x).toBe(42);
    const loaded = await store.load(run, 7);
    expect(loaded.grids.keys().sort()).toEqual(b.keys().sort());
    // The version-6 chunks came along, set aside as before.
    expect(loaded.stale).toBe(b.keys().length);
    expect((await store.loadDamage(run, 7)).get({ x: 1, y: 2, z: 3 })).toBe(9);
    expect(await kv.keys('moon-1/')).toEqual([]);
    expect(await kv.get('moon-1#player')).toBeUndefined();
    expect(await kv.get('moon-1#damage')).toBeUndefined();
    // Only the viewer uses the stock: it stays with the planet.
    expect(await kv.get('moon-1#stock')).toBeDefined();
    expect(await store.migratePlanet('moon-1', 4)).toBeNull();
    expect((await store.loadPlayer(run)).record?.x).toBe(42);
  });

  it('moves an unreadable record, or one past the zones, to zone 0, and never over a run already there', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv);
    await kv.put('moon-1#player', new Uint8Array([1, 2, 3]));
    expect(await store.migratePlanet('moon-1', 4)).toBe(0);
    expect(await kv.get('moon-1@0#player')).toEqual(new Uint8Array([1, 2, 3]));
    await store.savePlayer('moon-3', record(9, 8));
    expect(await store.migratePlanet('moon-3', 4)).toBe(0);
    expect((await store.loadPlayer(DigStore.runId('moon-3', 0))).record?.x).toBe(8);
    await store.savePlayer('moon-2', record(1, 5));
    await store.savePlayer(DigStore.runId('moon-2', 1), record(1, 6));
    expect(await store.migratePlanet('moon-2', 4)).toBeNull();
    expect((await store.loadPlayer('moon-2')).record?.x).toBe(5);
    expect((await store.loadPlayer(DigStore.runId('moon-2', 1))).record?.x).toBe(6);
  });
});
