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
import { DigStore, MemoryKv } from '../../src/voxel/store';

const planet = { meta: { id: 'moon-7', generatorVersion: 1 } } as unknown as PlanetData;
const record = (x: number): PlayerRecord => {
  const gear = new Gear();
  return {
    v: 3, pad: 0, x, y: 0, z: 0, yaw: 0, pitch: 0, shoulder: false, aboard: false, jet: T.onFoot.jetSeconds,
    gear, hold: new Cargo(T.gear.holdKg), locker: new Cargo(Infinity), mule: new Mule(0, 0, 0), oxygen: new Oxygen(),
    crew: Crew.start(() => gear.newPack()), chargeSize: T.blockDig.chargeMin,
  };
};

/** Memory storage whose reads of the player record fail, as a broken IndexedDB can. */
class FailingPlayerKv extends MemoryKv {
  failing = true;
  async get(key: string): Promise<Uint8Array | undefined> {
    if (this.failing && key === DigStore.playerKey(planet.meta.id)) throw new Error('read failed');
    return super.get(key);
  }
}

describe('GameSaves', () => {
  it('never saves over a player record it could not read', async () => {
    const kv = new FailingPlayerKv();
    const ds = new DigStore(kv);
    await ds.savePlayer(planet.meta.id, record(42));
    const saves = new GameSaves(Promise.resolve(ds));
    const loaded = await saves.load(planet);
    expect(loaded.record).toBeNull();
    expect(loaded.unread).toBe(true);
    expect(loaded.corrupt).toBe(false);
    saves.savePlayer(planet, record(1));
    await saves.flush();
    kv.failing = false;
    expect((await ds.loadPlayer(planet.meta.id)).record?.x).toBe(42);
  });

  it('saves the player record after a clean read', async () => {
    const kv = new FailingPlayerKv();
    kv.failing = false;
    const ds = new DigStore(kv);
    const saves = new GameSaves(Promise.resolve(ds));
    const loaded = await saves.load(planet);
    expect(loaded.unread).toBe(false);
    saves.savePlayer(planet, record(5));
    await saves.flush();
    expect((await ds.loadPlayer(planet.meta.id)).record?.x).toBe(5);
  });
});
