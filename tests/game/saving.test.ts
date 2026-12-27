import { describe, expect, it } from 'vitest';
import { groundOf, journeyOf, moon, siteAt } from './journeyWorld';
import { encodeGround, encodeJourney } from '../../src/game/journey';
import { GameSaves } from '../../src/game/saving';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { BlockDamage } from '../../src/voxel/damage';
import { DigStore, MemoryKv } from '../../src/voxel/store';

const ID = moon.meta.id;
class FailingKv extends MemoryKv {
  failing: string | null = null;
  async get(key: string): Promise<Uint8Array | undefined> {
    if (this.failing === key) throw new Error('read failed');
    return super.get(key);
  }
}

describe('GameSaves (flight design, part 2)', () => {
  it('writes the journey and the ground it is on together, and reads both back', async () => {
    const ds = new DigStore(new MemoryKv()), saves = new GameSaves(Promise.resolve(ds));
    expect(await saves.loadJourney()).toEqual({ journey: null, corrupt: false, unread: false });
    const j = journeyOf();
    j.clock = 90;
    saves.save(encodeJourney(j), ID, encodeGround(groundOf([siteAt(100, 100)])));
    await saves.flush();
    expect((await saves.loadJourney()).journey?.clock).toBe(90);
    expect((await saves.load(moon)).ground?.sites.length).toBe(1);
    expect(await ds.grounds()).toEqual([ID]);
  });
  it('keeps the digs and the damage of a planet, and forgets everything when a new journey begins, but not the old games', async () => {
    const kv = new MemoryKv(), ds = new DigStore(kv), saves = new GameSaves(Promise.resolve(ds));
    await kv.put(DigStore.playerKey(DigStore.runId(ID, 0)), new Uint8Array([1]));
    await saves.load(moon);
    const dug = new BlockGrids(), damage = new BlockDamage();
    dug.set(3, 4, 5, BROKEN);
    damage.add({ x: 1, y: 2, z: 3 }, 9);
    saves.queueGrids(moon, dug, dug.keys());
    saves.queueDamage(moon, damage);
    saves.save(encodeJourney(journeyOf()), ID, encodeGround(groundOf([])));
    await saves.flush();
    const back = await saves.load(moon);
    expect(back.blocks.keys()).toEqual(dug.keys());
    expect(back.damage.get({ x: 1, y: 2, z: 3 })).toBe(9);
    await saves.clear();
    expect(await kv.keys('')).toEqual([DigStore.playerKey(DigStore.runId(ID, 0))]);
    expect((await saves.load(moon)).blocks.keys()).toEqual([]);
  });
  it('keeps one copy of a journey from before losing was final, which a new journey does not clear', async () => {
    const kv = new MemoryKv(), ds = new DigStore(kv), saves = new GameSaves(Promise.resolve(ds)), ground = encodeGround(groundOf([siteAt(100, 100)]));
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(journeyOf()))) as Record<string, unknown>;
    delete o.fleet;
    const old = new TextEncoder().encode(JSON.stringify(o));
    await ds.saveJourney(old, ID, ground);
    expect((await saves.loadJourney()).journey?.fleet.flying.id).toBe('basic');
    const copies = await kv.keys('before-ships:');
    expect(copies).toHaveLength(2);
    expect(await kv.get('before-ships:journey#record')).toEqual(old);
    // One that has the new rules is not copied over it, and clearing leaves it.
    saves.save(encodeJourney(journeyOf()), ID, ground);
    await saves.flush();
    await saves.loadJourney();
    await saves.clear();
    expect(await kv.get('before-ships:journey#record')).toEqual(old);
    expect(await ds.grounds()).toEqual([]);
    expect(await ds.oldRuns()).toEqual([]);
  });
  it('keeps one copy of a journey from before the flight office', async () => {
    const kv = new MemoryKv(), ds = new DigStore(kv), saves = new GameSaves(Promise.resolve(ds)), ground = encodeGround(groundOf([siteAt(100, 100)]));
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(journeyOf()))) as Record<string, unknown>;
    delete o.office;
    const old = new TextEncoder().encode(JSON.stringify(o));
    await ds.saveJourney(old, ID, ground);
    expect((await saves.loadJourney()).journey?.office.own).toBe('standard');
    expect(await kv.get('before-office:journey#record')).toEqual(old);
    saves.save(encodeJourney(journeyOf()), ID, ground);
    await saves.flush();
    await saves.loadJourney();
    expect(await kv.get('before-office:journey#record')).toEqual(old);
  });
  it('writes nothing over a journey or a ground the store failed to read', async () => {
    const kv = new FailingKv(), ds = new DigStore(kv), j = journeyOf();
    j.clock = 42;
    await ds.saveJourney(encodeJourney(j), ID, encodeGround(groundOf([])));
    for (const key of [DigStore.JOURNEY, DigStore.groundKey(ID)]) {
      const saves = new GameSaves(Promise.resolve(ds));
      kv.failing = key;
      if (key === DigStore.JOURNEY) expect(await saves.loadJourney()).toEqual({ journey: null, corrupt: false, unread: true });
      else await expect(saves.load(moon)).rejects.toThrow();
      saves.save(encodeJourney(journeyOf()), null, null);
      await saves.flush();
      kv.failing = null;
      expect((await saves.loadJourney()).journey?.clock).toBe(42);
    }
  });
  it('sets aside what does not make sense', async () => {
    const kv = new MemoryKv(), ds = new DigStore(kv), saves = new GameSaves(Promise.resolve(ds)), bad = new Uint8Array([1, 2]);
    await kv.put(DigStore.JOURNEY, bad);
    await kv.put(DigStore.groundKey(ID), bad);
    expect((await saves.loadJourney()).corrupt).toBe(true);
    expect((await saves.load(moon)).corrupt).toBe(true);
    expect(await kv.get(`${DigStore.JOURNEY}-bad1`)).toEqual(bad);
    expect(await kv.get(`${DigStore.groundKey(ID)}-bad1`)).toEqual(bad);
  });
});
