import { describe, expect, it } from 'vitest';
import { groundOf, ice, journeyOf, moon, oldRecord, siteAt } from './journeyWorld';
import { Base } from '../../src/game/base';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { TUNING as T } from '../../src/data/tuning';
import { Voyage } from '../../src/space/voyage';
import { packIdsIn } from '../../src/game/equipment';
import { joinGames, oldGames } from '../../src/game/joinGames';
import { beforeLease, decodeGround, decodeJourney, encodeGround, encodeJourney, siteDistance, siteEmpty, type GroundRecord } from '../../src/game/journey';
import { fuelFromWater, loadLander, moveGoods, unloadLander, waterIn, type Aboard } from '../../src/game/mothership';
import { allOres, renumber, STORE_ORES } from '../../src/game/oreNames';
import { itemName } from '../../src/game/pickup';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { DigStore, MemoryKv } from '../../src/voxel/store';

const metaOf = (id: string) => Promise.resolve(id === moon.meta.id ? moon.meta : id === ice.meta.id ? ice.meta : null);
const kgOf = (c: Cargo, name: string, ores: readonly string[] = STORE_ORES) => c.stacks.filter((s) => itemName(s.item, ores) === name).reduce((n, s) => n + s.kg, 0);

describe('the journey and a ground as saved', () => {
  it('come back the same, and the journey keeps no planet\'s things', () => {
    const j = journeyOf();
    j.stores.add({ kind: 'ore', slot: 3 }, 500);
    j.ship.marks = [{ x: 1, y: 2, z: 3, yaw: 0 }];
    const b = decodeJourney(encodeJourney(j));
    expect(b.stores.kg()).toBe(500);
    expect(b.crew.left).toBe(j.crew.left);
    expect(b.ship.marks).toEqual([]);
    expect(b.ship.leg).toEqual({ kind: 'away' });
    const g = decodeGround(encodeGround(groundOf([siteAt(100, 100), siteAt(900, 100)])));
    expect(g.sites.map((s) => s.base.builder?.x)).toEqual([100, 900]);
    expect(encodeGround(g)).toEqual(encodeGround(groundOf([siteAt(100, 100), siteAt(900, 100)])));
  });
  it('are refused when they make no sense: a pack in two places, a base that is not there', () => {
    const j = journeyOf(), pack = j.locker.stacks.find((s) => s.item.kind === 'item' && s.item.id === 'pack')!;
    j.stores.stacks.push(structuredClone(pack));
    expect(() => decodeJourney(encodeJourney(j))).toThrow('Journey is corrupt');
    expect(() => decodeGround(encodeGround({ ...groundOf([siteAt(0, 0)]), active: 3 }))).toThrow('Ground is corrupt');
  });
  it('tell how far a base is, and whether a place is one', () => {
    expect(siteDistance(siteAt(100, 100), 130, 140)).toBeCloseTo(50, 6);
    expect(siteEmpty(siteAt(0, 0))).toBe(false);
    expect(siteEmpty(siteAt(0, 0, false))).toBe(true);
    const s = siteAt(0, 0, false);
    s.mule.cargo.add({ kind: 'block', material: 1 }, 100);
    expect(siteEmpty(s)).toBe(false);
  });
});

describe('the mothership and the station as saved', () => {
  it('keeps which mothership she is; one from before has the present one', () => {
    const j = journeyOf();
    expect(j.hull).toBe('standard');
    j.hull = 'freighter';
    expect(decodeJourney(encodeJourney(j)).hull).toBe('freighter');
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(j))) as Record<string, unknown>;
    delete o.hull;
    expect(decodeJourney(new TextEncoder().encode(JSON.stringify(o))).hull).toBe('standard');
    expect(() => decodeJourney(new TextEncoder().encode(JSON.stringify({ ...o, hull: 'yacht' })))).toThrow('corrupt');
  });
  it('comes back where she was, with what lies at the station', () => {
    const j = journeyOf(), y = new Voyage([moon.meta.id], () => 0, 500);
    y.leave();
    for (let i = 0; i < 100; i++) y.step(0.05, { engine: true, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false });
    j.clock = y.time;
    j.voyage = y.toRecord();
    j.station.add({ kind: 'ore', slot: 2 }, 900);
    const b = decodeJourney(encodeJourney(j)), z = new Voyage([moon.meta.id], () => 0, b.clock);
    z.load(b.voyage, b.clock, b.planet);
    expect([z.mode, z.fuel]).toEqual(['fly', y.fuel]);
    expect(z.p.distanceTo(y.p)).toBeLessThan(1e-6);
    expect(b.station.kg()).toBe(900);
  });
  it('keeps the fuel she had when saved at the dock', () => {
    const j = journeyOf(), y = new Voyage([moon.meta.id], () => 0, 500);
    y.fuel = 120;
    j.clock = y.time;
    j.voyage = y.toRecord();
    const b = decodeJourney(encodeJourney(j)), z = new Voyage([moon.meta.id], () => 0, b.clock);
    z.load(b.voyage, b.clock, b.planet);
    expect([z.mode, z.at.id, z.fuel]).toEqual(['dock', 'station', 120]);
  });
  it('a journey from before she flew starts at the station, or above the world it is on, and keeps stores over the limit', () => {
    const j = journeyOf();
    j.stores.add({ kind: 'ore', slot: 1 }, 700_000);
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(j))) as Record<string, unknown>;
    delete o.voyage;
    delete o.station;
    const b = decodeJourney(new TextEncoder().encode(JSON.stringify(o)));
    expect([b.voyage, b.station.kg(), b.stores.kg()]).toEqual([null, 0, 700_000]);
    const y = new Voyage([moon.meta.id], () => 0, 0);
    y.load(null, 0, null);
    expect([y.mode, y.at.id]).toEqual(['dock', 'station']);
    y.load(null, 0, moon.meta.id);
    expect([y.mode, y.at.id]).toEqual(['orbit', moon.meta.id]);
  });
});

describe('her parts as saved', () => {
  it('a journey from before there was an autopilot has none', () => {
    const j = journeyOf();
    j.her.hold = 2;
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(j))) as { her: Record<string, number> };
    delete o.her.autopilot;
    expect(decodeJourney(new TextEncoder().encode(JSON.stringify(o))).her).toMatchObject({ hold: 2, autopilot: 0 });
    j.her.autopilot = 1;
    expect(decodeJourney(encodeJourney(j)).her.autopilot).toBe(1);
  });
});

describe('her hold and her tank', () => {
  it('goods over the limit can go to the station, and no more comes in than fits', () => {
    const hold = new Cargo(T.voyage.hold), dock = new Cargo(Infinity), shuttle = new Cargo(40_000);
    for (let i = 0; i < 27; i++) hold.add({ kind: 'block', material: 1 }, 15_000);
    shuttle.add({ kind: 'block', material: 1 }, 15_000);
    const before = hold.kg() + shuttle.kg();
    shuttle.moveInto(hold, true);
    expect(hold.kg()).toBeLessThanOrEqual(T.voyage.hold);
    expect(hold.kg() + shuttle.kg()).toBe(before);
    const kg = hold.kg();
    expect(moveGoods(hold, dock)).toBe(kg);
    expect([hold.kg(), dock.kg()]).toEqual([0, kg]);
  });
  it('makes fuel of water, no more than the tank takes, and leaves what is not water', () => {
    const c = new Cargo(Infinity), slot = STORE_ORES.findIndex((o) => /water|ice/.test(o)) + 1;
    expect(slot).toBeGreaterThan(0);
    c.add({ kind: 'ore', slot }, 10_000);
    c.add({ kind: 'block', material: 1 }, 15_000);
    const w = waterIn(c);
    expect(w).toBeGreaterThan(0);
    const made = fuelFromWater(c, w / 2);
    expect(made).toBeLessThanOrEqual(w / 2 + 1e-9);
    expect(made + waterIn(c)).toBeCloseTo(w, 6);
    fuelFromWater(c, 1000);
    expect([waterIn(c), c.kg()]).toEqual([0, 15_000]);
  });
});

describe('ore between planets', () => {
  it('keeps its name when it goes up from one planet and down to another', () => {
    const c = journeyOf().stores, m = allOres(moon.meta.geology.commodities), i = allOres(ice.meta.geology.commodities);
    c.add({ kind: 'ore', slot: 2 }, 70);
    c.add({ kind: 'ore', slot: 1 }, 30);
    expect(kgOf(c, 'Copper ore', m)).toBe(70);
    renumber(c, m, STORE_ORES);
    renumber(c, STORE_ORES, i);
    expect(kgOf(c, 'Copper ore', i)).toBe(70);
    expect(kgOf(c, 'Iron ore', i)).toBe(30);
  });
});

describe('loading the lander', () => {
  const aboard = (): Aboard => {
    const j = journeyOf();
    j.stores.add({ kind: 'block', material: 1 }, 15000);
    j.stores.add({ kind: 'block', material: 1 }, 15000);
    j.stores.add({ kind: 'block', material: 1 }, 15000);
    return { stores: j.stores, hold: j.hold, locker: j.locker };
  };
  it('takes as much as the hold carries, tools go to the locker, and nothing is lost on the way back', () => {
    const a = aboard(), tools = a.locker.stacks.reduce((n, s) => n + s.count, 0);
    expect(loadLander(a, 0, Infinity)).toEqual({ moved: 2, full: true });
    expect(a.stores.kg()).toBe(15000);
    expect(unloadLander(a, 'locker', 0, 1)).toBe(1);
    expect(loadLander(a, a.stores.stacks.findIndex((s) => s.item.kind === 'item'), 1)).toEqual({ moved: 1, full: false });
    expect(a.locker.stacks.reduce((n, s) => n + s.count, 0)).toBe(tools);
    unloadLander(a, 'hold', 0, Infinity);
    expect([a.hold.kg(), a.stores.kg()]).toEqual([0, 45000]);
  });
});

describe('the games from before as one journey', () => {
  async function world() {
    const ds = new DigStore(new MemoryKv()), save = async (planet: typeof moon, pad: number, ore: number, x: number) => {
      const r = oldRecord(pad), id = DigStore.runId(planet.meta.id, pad), dug = new BlockGrids();
      r.hold.add({ kind: 'ore', slot: ore }, 100);
      r.base = new Base();
      r.base.builder = new BuilderUnit(r.x, 20, r.z + 10, 0);
      dug.set(x, 4, 5, BROKEN);
      await ds.savePlayer(id, r);
      await ds.save(id, 1, dug, dug.keys());
      return r;
    };
    return { ds, records: [await save(moon, 0, 1, 3), await save(moon, 1, 2, 9), await save(ice, 0, 1, 3)] };
  }
  it('keeps every base, hole, thing and crew member, and goes on where you say', async () => {
    const { ds, records } = await world(), crew = records.reduce((n, r) => n + r.crew.left, 0), tools = records.reduce((n, r) => n + r.locker.stacks.reduce((m, s) => m + s.count, 0), 0);
    const old = await oldGames(ds, metaOf);
    expect([old.games.length, old.skipped]).toEqual([3, 0]);
    const at = old.games.findIndex((g) => g.planetId === moon.meta.id && g.pad === 1);
    await joinGames(ds, old.games, at, metaOf);
    const j = decodeJourney((await ds.loadRecord(DigStore.JOURNEY))!);
    expect([j.planet, j.x, j.crew.left, j.ship.leg.kind]).toEqual([moon.meta.id, records[1].x, crew, 'ground']);
    // The other two landers' iron (moon) and copper (ice) are in the stores by name; yours is still in your hold.
    expect([kgOf(j.stores, 'Iron ore'), kgOf(j.stores, 'Copper ore')]).toEqual([100, 100]);
    expect(kgOf(j.hold, 'Copper ore', allOres(moon.meta.geology.commodities))).toBe(100);
    expect([j.stores, j.locker].reduce((n, c) => n + c.stacks.filter((s) => s.item.kind === 'item').reduce((m, s) => m + s.count, 0), 0)).toBe(tools);
    const packs = [...j.crew.kits.flatMap((k) => k.packIds()), ...packIdsIn(j.stores), ...packIdsIn(j.locker)];
    expect(new Set(packs).size).toBe(packs.length);
    const g = decodeGround((await ds.loadRecord(DigStore.groundKey(moon.meta.id)))!) as GroundRecord;
    expect(g.sites.map((s) => s.base.builder!.x).sort((a, b) => a - b)).toEqual([500, 1400]);
    expect(g.sites[g.active].base.builder!.x).toBe(1400);
    const dug = (await ds.load(DigStore.groundId(moon.meta.id), 1)).grids;
    expect([dug.state(3, 4, 5), dug.state(9, 4, 5)]).toEqual([BROKEN, BROKEN]);
    expect(decodeGround((await ds.loadRecord(DigStore.groundKey(ice.meta.id)))!).sites.length).toBe(1);
  });
  it('leaves the old games as they were, and doing it again gives the same', async () => {
    const { ds } = await world(), id = DigStore.playerKey(DigStore.runId(moon.meta.id, 0)), before = await ds.loadRecord(id);
    const one = await joinGames(ds, (await oldGames(ds, metaOf)).games, 0, metaOf), a = await ds.loadRecord(DigStore.JOURNEY);
    expect(await ds.loadRecord(id)).toEqual(before);
    await joinGames(ds, (await oldGames(ds, metaOf)).games, 0, metaOf);
    expect(await ds.loadRecord(DigStore.JOURNEY)).toEqual(a);
    expect(one.stores.kg()).toBeGreaterThan(0);
  });
  it('owes nothing signed yet: a joined game with a living crew signs at its next dock', async () => {
    const { ds } = await world(), j = await joinGames(ds, (await oldGames(ds, metaOf)).games, 0, metaOf);
    const back = decodeJourney((await ds.loadRecord(DigStore.JOURNEY))!);
    for (const l of [j.lender, back.lender]) expect([l.signed, l.away, l.contracts.length]).toEqual([false, true, 0]);
  });
  it('sends a new crew when nobody is left', async () => {
    const ds = new DigStore(new MemoryKv()), r = oldRecord(0);
    while (r.crew.left > 0) r.crew.die({ x: 1, y: 2, z: 3 });
    await ds.savePlayer(DigStore.runId(moon.meta.id, 0), r);
    const j = await joinGames(ds, (await oldGames(ds, metaOf)).games, 0, metaOf);
    expect(j.crew.left).toBeGreaterThan(0);
    expect(j.ship.leg.kind).toBe('away');
    expect(decodeGround((await ds.loadRecord(DigStore.groundKey(moon.meta.id)))!).sites[0].bodies.length).toBeGreaterThan(0);
  });
});

describe('money in the journey', () => {
  it('is saved, and an older journey begins with none, at the same prices every time', async () => {
    const { newJourney } = await import('../../src/game/joinGames');
    const j = newJourney(0.3);
    j.market.money = 1234.5;
    const back = decodeJourney(encodeJourney(j));
    expect(back.market.money).toBe(1234.5);
    expect(back.market.start).toBe(j.market.start);
    const old = JSON.parse(new TextDecoder().decode(encodeJourney(j))) as Record<string, unknown>;
    delete old.market;
    const bytes = new TextEncoder().encode(JSON.stringify(old)), a = decodeJourney(bytes), b = decodeJourney(bytes);
    expect(a.market.money).toBe(0);
    expect(a.market.toJSON()).toEqual(b.market.toJSON());
  });
});

describe('the lender in the journey (leasing design)', () => {
  it('a new journey has signed the start for her and its basic lander', () => {
    const j = journeyOf();
    expect(j.lender.holding({ kind: 'her' })).toBe('leaseToOwn');
    expect(j.lender.holding({ kind: 'shuttle', n: j.fleet.flying.n })).toBe('leaseToOwn');
    expect(decodeJourney(encodeJourney(j)).lender).toEqual(j.lender);
  });
  it('a journey from before leasing reads with nothing signed, and is the one copied aside', () => {
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(journeyOf()))) as Record<string, unknown>;
    delete o.lender;
    const old = new TextEncoder().encode(JSON.stringify(o)), j = decodeJourney(old);
    expect([j.lender.signed, j.lender.contracts.length, beforeLease(old), beforeLease(encodeJourney(journeyOf()))]).toEqual([false, 0, true, false]);
    // Docked at the station (no voyage, no planet): it signs after its next trip; under way, at its next dock.
    expect(j.lender.away).toBe(false);
    expect(decodeJourney(new TextEncoder().encode(JSON.stringify({ ...o, planet: moon.meta.id }))).lender.away).toBe(true);
  });
  it('refuses a lender that leases a shuttle there is not', () => {
    const j = journeyOf();
    j.lender.take({ kind: 'shuttle', n: 99 }, 'Hauler', 'rented', 300);
    expect(() => decodeJourney(encodeJourney(j))).toThrow('corrupt');
  });
});
