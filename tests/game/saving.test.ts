import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Gear } from '../../src/game/gear';
import { Mule } from '../../src/game/mule';
import { Oxygen } from '../../src/game/oxygen';
import type { PlayerRecord } from '../../src/game/save';
import { GameSaves } from '../../src/game/saving';
import type { PlanetData } from '../../src/planetgen/generate';
import { Cargo } from '../../src/game/cargo';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { BlockDamage } from '../../src/voxel/damage';
import { DigStore, MemoryKv } from '../../src/voxel/store';

const planet = { meta: { id: 'moon-7', generatorVersion: 1 } } as unknown as PlanetData;
const run0 = DigStore.runId(planet.meta.id, 0);
const record = (x: number, pad = 0): PlayerRecord => {
  const gear = new Gear();
  return {
    v: 4, pad, x, y: 0, z: 0, yaw: 0, pitch: 0, shoulder: false, aboard: false, jet: T.onFoot.jetSeconds,
    gear, hold: new Cargo(T.gear.holdKg), locker: new Cargo(Infinity), mule: new Mule(0, 0, 0), oxygen: new Oxygen(),
    crew: Crew.start(() => gear.newPack()), chargeSize: T.blockDig.chargeMin,
  };
};

/** Memory storage whose reads of zone 0's player record fail, as a broken IndexedDB can. */
class FailingPlayerKv extends MemoryKv {
  failing = true;
  async get(key: string): Promise<Uint8Array | undefined> {
    if (this.failing && key === DigStore.playerKey(run0)) throw new Error('read failed');
    return super.get(key);
  }
}

describe('GameSaves', () => {
  it('never saves over a player record it could not read', async () => {
    const kv = new FailingPlayerKv();
    const ds = new DigStore(kv);
    await ds.savePlayer(run0, record(42));
    const saves = new GameSaves(Promise.resolve(ds));
    const loaded = await saves.load(planet, 0);
    expect(loaded.record).toBeNull();
    expect(loaded.unread).toBe(true);
    expect(loaded.corrupt).toBe(false);
    saves.savePlayer(planet, record(1));
    await saves.flush();
    kv.failing = false;
    expect((await ds.loadPlayer(run0)).record?.x).toBe(42);
  });

  it('saves the player record after a clean read', async () => {
    const kv = new FailingPlayerKv();
    kv.failing = false;
    const ds = new DigStore(kv);
    const saves = new GameSaves(Promise.resolve(ds));
    const loaded = await saves.load(planet, 0);
    expect(loaded.unread).toBe(false);
    saves.savePlayer(planet, record(5));
    await saves.flush();
    expect((await ds.loadPlayer(run0)).record?.x).toBe(5);
  });

  it("keeps each landing zone's run apart: digs, damage and the player record (back and landing design, 3)", async () => {
    const ds = new DigStore(new MemoryKv());
    const saves = new GameSaves(Promise.resolve(ds));
    await saves.load(planet, 0);
    const dug = new BlockGrids();
    dug.set(3, 4, 5, BROKEN);
    saves.queueGrids(planet, dug, dug.keys());
    const damage = new BlockDamage();
    damage.add({ x: 1, y: 2, z: 3 }, 9);
    saves.queueDamage(planet, damage);
    saves.savePlayer(planet, record(7));
    await saves.flush();

    const other = await saves.load(planet, 1);
    expect(other.blocks.keys()).toEqual([]);
    expect(other.damage.get({ x: 1, y: 2, z: 3 })).toBe(0);
    expect(other.record).toBeNull();
    saves.savePlayer(planet, record(8, 1));
    await saves.flush();

    const back = await saves.load(planet, 0);
    expect(back.blocks.keys()).toEqual(dug.keys());
    expect(back.damage.get({ x: 1, y: 2, z: 3 })).toBe(9);
    expect(back.record?.x).toBe(7);
    expect((await ds.loadPlayer(DigStore.runId(planet.meta.id, 1))).record?.x).toBe(8);
    // Nothing is written under the planet's own id any more.
    expect(await ds.loadPlayer(planet.meta.id)).toEqual({ record: null, corrupt: false });
  });
});
