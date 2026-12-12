import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Oxygen } from '../../src/game/oxygen';
import type { PlayerRecord } from '../../src/game/save';
import { GameSaves } from '../../src/game/saving';
import type { PlanetData } from '../../src/planetgen/generate';
import { Inventory } from '../../src/voxel/inventory';
import { DigStore, MemoryKv } from '../../src/voxel/store';

const planet = { meta: { id: 'moon-7', generatorVersion: 1 } } as unknown as PlanetData;
const record = (x: number): PlayerRecord => ({
  v: 1, pad: 0, x, y: 0, z: 0, yaw: 0, pitch: 0, shoulder: false, aboard: false, jet: T.onFoot.jetSeconds,
  pack: new Inventory(8, 50), hold: new Inventory(40, 50), oxygen: new Oxygen(), crew: new Crew(2),
  tool: 'laser', tier: 1, chargeSize: T.blockDig.chargeMin,
});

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
