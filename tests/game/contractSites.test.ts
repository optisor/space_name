import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import type { PlanetData } from '../../src/planetgen/generate';
import { Base, MOVE_ABOVE_FIRST, moveRefusal, takeBackRefusal, THEIRS, type Piece } from '../../src/game/base';
import { builtAt, landingBy, markPlaces, placeFor, wreckFor } from '../../src/game/contractSites';
import { Contracts, haveKg, type Job, type Offer, type Work } from '../../src/game/contracts';
import { Follower } from '../../src/game/follower';
import { GroundWork, type GroundHost } from '../../src/game/groundWork';
import { Cargo } from '../../src/game/cargo';
import { Mule } from '../../src/game/mule';
import { allOres } from '../../src/game/oreNames';
import { steepest } from '../../src/game/descentMap';
import { wreckJSON, wreckOf } from '../../src/game/shipState';

const land = (h: (x: number, z: number) => number) => ({
  heights: { height: h, slopeDeg: (x: number, z: number) => (Math.atan(Math.hypot(h(x + 1, z) - h(x - 1, z), h(x, z + 1) - h(x, z - 1)) / 2) * 180) / Math.PI },
  meta: { id: 'moon-1001', size: 4000, seed: 5, landingAreas: [0, 1, 2].map((i) => ({ id: `la-${i}`, name: `Zone ${i}`, x: 100 + 1800 * i, z: 90, y: 0, radius: 8, difficulty: i })), geology: { commodities: ['iron', 'copper'] } },
}) as unknown as PlanetData;
const hills = land((x, z) => 12 * Math.sin(x / 40) * Math.cos(z / 33)), flat = land(() => 0);
const offer = (work: Work, id = '1-0-0', seed = 77): Offer => ({ id, who: 'x', world: 'moon-1001', work, stars: 0, cr: 300, thing: null, time: 1000, seed });
const DOWN = (_x: number, y: number) => (y < 0 ? 1 : -1);

describe('marked places', () => {
  it('lie near a landing zone, on fair ground, apart, and always the same', () => {
    for (let seed = 1; seed < 60; seed++) for (const stars of [0, 4]) {
      const at = placeFor(hills, { seed, stars }, () => Infinity, []);
      expect(placeFor(hills, { seed, stars }, () => Infinity, [])).toEqual(at);
      expect(steepest(hills, at.x, at.z)).toBeLessThanOrEqual(T.landing.maxSlope);
      expect(Math.min(...hills.meta.landingAreas.map((a) => Math.hypot(a.x - at.x, a.z - at.z)))).toBeLessThanOrEqual(T.contracts.from[1] + 2);
      expect(at.x > 50 && at.z > 50).toBe(true);
      const by = landingBy(hills, at), d = Math.hypot(by.x - at.x, by.z - at.z);
      expect(d).toBeGreaterThan(20);
      expect(d).toBeLessThan(T.base.range / 2);
      expect(steepest(hills, by.x, by.z)).toBeLessThanOrEqual(T.landing.maxSlope);
    }
  });
  it('are given once, away from your base and from each other', () => {
    const c = new Contracts(), near = (x: number, z: number) => Math.hypot(x - 200, z - 200);
    for (let i = 0; i < 3; i++) c.take(offer(i ? { kind: 'miner' } : { kind: 'pad', size: 6, lamps: 4 }, `${i}-0-0`, 100 + i), 0);
    expect(markPlaces(c, flat, near)).toBe(true);
    const at = c.jobs.map((j) => j.at!);
    for (const a of at) {
      expect(near(a.x, a.z)).toBeGreaterThan(50);
      for (const b of at) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(50);
    }
    expect(markPlaces(c, flat, () => 0)).toBe(false);
    expect(c.jobs.map((j) => j.at)).toEqual(at);
  });
});

describe('building for others', () => {
  const add = (b: Base, kind: 'solar' | 'battery', x: number, z: number) => {
    const id = 1 + b.modules.length;
    b.modules.push({ id, kind, x, y: 0, z, yaw: 0, legs: [0, 0, 0, 0], fromKit: true });
    if (kind === 'battery') b.charge.set(id, 1);
    b.revision++;
    return id;
  };
  it('wants the panels and the battery of a field at the mark, and wired', () => {
    const b = new Base(), w: Work = { kind: 'field', solar: 2, battery: 1 }, at = { x: 100, z: 100 }, see = () => builtAt(b, w, at, () => 0);
    expect(see().done).toBe(false);
    const s1 = add(b, 'solar', 100, 100), s2 = add(b, 'solar', 100, 112), t = add(b, 'battery', 108, 100);
    expect(see().done).toBe(false);
    expect(b.addWire(s1, t)).toBe(true);
    expect(see()).toMatchObject({ done: false, text: 'not all wired together: a power pole joins them' });
    b.addWire(s2, t);
    expect(see().done).toBe(true);
    expect(see().ids.sort()).toEqual([s1, s2, t]);
    expect(builtAt(b, w, { x: 160, z: 100 }, () => 0).done).toBe(false);
  });
  it('wants all of a pad level, and its lamps lit', () => {
    const b = new Base(), w: Work = { kind: 'pad', size: 6, lamps: 4 }, at = { x: 100, z: 100 };
    let bump = 0.6;
    const ground = (x: number, z: number) => (x < 98 && z < 98 ? bump : 0);
    for (const [i, [x, z]] of [[97, 97], [102, 97], [97, 102], [102, 102]].entries()) b.lamps.push({ id: 10 + i, kind: 'polelamp', x, y: 0, z, fromKit: true, face: 0 });
    expect(builtAt(b, w, at, ground)).toMatchObject({ done: false, text: '35 of 36 m² level, 0 of 4 lamps lit' });
    for (let i = 0; i < 4; i++) (b.power.on as Set<number>).add(10 + i);
    expect(builtAt(b, w, at, ground).done).toBe(false);
    bump = 0.1;
    expect(builtAt(b, w, at, ground).done).toBe(true);
    expect(builtAt(b, w, at, () => NaN).done).toBe(false);
  });
  it('cannot be taken back or moved once it is the client’s, also after a reload', () => {
    const b = new Base();
    const id = add(b, 'solar', 100, 100), own = add(b, 'solar', 140, 100), far = { x: 0, y: 0, z: 0 };
    (b as unknown as { nextId: number }).nextId = 50;
    b.theirs.add(id);
    const again = Base.fromJSON(JSON.parse(JSON.stringify(b)));
    for (const x of [b, again]) {
      const piece = (n: number): Piece => ({ kind: 'module', module: x.get(n)! });
      expect(takeBackRefusal(x, piece(id), far)).toBe(THEIRS);
      expect(moveRefusal(x, piece(id), far)).toBe(THEIRS);
      expect(takeBackRefusal(x, piece(own), far)).toBeNull();
    }
    expect(MOVE_ABOVE_FIRST).not.toBe(THEIRS);
    expect(() => Base.fromJSON({ ...JSON.parse(JSON.stringify(b)), theirs: [999] })).toThrow();
  });
});

/** A world of flat ground with somebody on it. */
function world(work: Work) {
  const contracts = new Contracts(), player = { x: 0, y: 0, z: 0 }, mule = new Mule(1e4, 0, 1e4), base = new Base(), ores = allOres(['iron', 'copper']), said: string[] = [], hold = new Cargo(Infinity);
  let ship: { x: number; y: number; z: number } | null = null, out = false, walking = true;
  const h: GroundHost = {
    contracts, planet: flat, ores, base, mule, player, muleOut: () => out, walking: () => walking, shuttle: () => ship, solid: DOWN, ground: () => 0, level: () => 0, ready: () => true, gravity: () => 1.6,
    aboard: () => [], here: () => [hold], time: () => 0, say: (t) => said.push(t), save: () => undefined,
  };
  const j = contracts.take(offer(work), 0)!, g = new GroundWork(h);
  const run = (s: number) => {
    for (let t = 0; t < s; t += 0.05) g.step(0.05);
  };
  return { g, j, h, player, mule, hold, contracts, said, run, setShip: (s: typeof ship) => (ship = s), setMule: (v: boolean) => (out = v), setWalking: (v: boolean) => (walking = v) };
}

describe('the rescue of a miner', () => {
  const found = () => {
    const w = world({ kind: 'miner' });
    w.g.arrive(() => Infinity, []);
    const f = w.g.miners.get(w.j.id)!;
    f.put(f.x, 0, f.z);
    Object.assign(w.player, { x: f.x + 2, y: 0, z: f.z });
    return { ...w, f };
  };
  it('walks after you to the shuttle, and home', () => {
    const w = found();
    expect(w.g.prompt()).toBe('E: take the miner with you');
    w.run(2);
    expect(w.j.miner).toBe('waits');
    expect(w.g.use()).toBe(true);
    for (let i = 0; i < 100; i++) {
      w.player.x += 0.6;
      w.run(0.2);
    }
    expect(Math.hypot(w.f.x - w.player.x, w.f.z - w.player.z)).toBeLessThan(9);
    w.setShip({ x: w.player.x + 3, y: 0, z: w.player.z });
    w.run(2);
    expect(w.j.miner).toBe('shuttle');
    expect(w.g.miners.size).toBe(0);
    expect(Contracts.missing(w.j, [])).not.toBeNull();
    w.g.docked();
    expect(w.j.miner).toBe('aboard');
    expect(Contracts.missing(w.j, [])).toBeNull();
  });
  it('comes on to the shuttle when you are aboard already', () => {
    const w = found();
    w.g.use();
    w.setWalking(false);
    w.setShip({ x: w.f.x + 25, y: 0, z: w.f.z });
    w.run(12);
    expect(w.j.miner).toBe('shuttle');
  });
  it('rides on the mule', () => {
    const w = found();
    w.g.use();
    w.setMule(true);
    Object.assign(w.mule, { x: w.f.x + 3, y: 0, z: w.f.z });
    expect(w.g.prompt()).toBe('E: the miner rides on the mule');
    w.g.use();
    w.mule.x += 40;
    w.run(0.2);
    expect(Math.hypot(w.f.x - w.mule.x, w.f.z - w.mule.z)).toBeLessThan(1);
    w.setShip({ x: w.mule.x + 5, y: 0, z: w.mule.z });
    w.run(0.2);
    expect(w.j.miner).toBe('shuttle');
  });
  it('waits when you die, leave, or crash with them', () => {
    const w = found();
    w.g.use();
    w.g.leave();
    expect(w.j.miner).toBe('waits');
    const x = w.f.x;
    w.player.x += 30;
    w.run(3);
    expect(w.f.x).toBeCloseTo(x, 1);
    w.j.miner = 'shuttle';
    w.g.miners.clear();
    w.g.thrownOut(500, 600);
    expect(w.j.miner).toBe('waits');
    expect(Math.hypot(w.j.at!.x - 500, w.j.at!.z - 600)).toBeLessThan(8);
    expect(w.g.miners.size).toBe(1);
  });
  it('stands where they were after a reload, on every leg of the way', () => {
    for (const miner of ['waits', 'walks', 'rides', 'shuttle', 'aboard'] as const) {
      const w = found();
      w.j.miner = miner;
      const again = Contracts.fromJSON(JSON.parse(JSON.stringify(w.contracts))), g = new GroundWork({ ...w.h, contracts: again });
      g.arrive(() => Infinity, []);
      expect(g.miners.size).toBe(miner === 'shuttle' || miner === 'aboard' ? 0 : 1);
      expect(again.jobs[0].at).toEqual(w.j.at);
    }
  });
  it('jumps up a step of a metre', () => {
    const f = new Follower(0, 0, 0), solid = (x: number, y: number, z: number) => (y < 0 || (z < -6 && y < 1) ? 1 : -1) + 0 * x;
    for (let t = 0; t < 12; t += 0.05) f.step(0.05, { x: 0, y: 1, z: -14 }, { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true }, solid);
    expect(f.y).toBeCloseTo(1, 1);
    expect(f.z).toBeLessThan(-10);
  });
});

describe('a wreck’s load', () => {
  it('lies there once, whatever is taken, and is gone with the work', () => {
    const w = world({ kind: 'load', good: 'copper', kg: 620 });
    let wrecks = w.g.arrive(() => Infinity, []);
    expect(wrecks).toHaveLength(1);
    expect(wrecks[0].cargo.kg()).toBeCloseTo(620);
    expect(haveKg('copper', [wrecks[0].cargo], w.h.ores)).toBeCloseTo(620);
    expect(wreckOf(JSON.parse(JSON.stringify(wreckJSON(wrecks[0])))).job).toBe(w.j.id);
    wrecks = w.g.arrive(() => Infinity, wrecks);
    expect(wrecks).toHaveLength(1);
    // Emptied and cleared away, it does not come again.
    expect(w.g.arrive(() => Infinity, [])).toHaveLength(0);
    const own = { ...wreckFor(w.j as Job, 0, w.h.ores), job: undefined };
    w.contracts.drop(w.j.id);
    expect(w.g.arrive(() => Infinity, [...wrecks, own])).toEqual([own]);
  });
  it('counts when you were at the wreck', () => {
    const w = world({ kind: 'load', good: 'copper', kg: 600 });
    w.g.arrive(() => Infinity, []);
    expect(w.g.lines()[0].text).toContain('find the wreck');
    expect(w.g.lines()[0].at).not.toBeNull();
    w.g.found(w.j.id);
    w.hold.add({ kind: 'ore', slot: w.h.ores.indexOf('copper') + 1 }, 200);
    expect(w.g.lines()[0]).toMatchObject({ at: null, late: false });
    expect(w.g.lines()[0].text).toContain('200 kg of 600 kg');
  });
});
