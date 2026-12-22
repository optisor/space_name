import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BuilderUnit, available, builderSources, builderSpot, canMake } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { itemKg, type ItemKind } from '../../src/game/mass';
import { BRICK, GLASS, GRANITE, GRAVEL, ICE, REGOLITH, SAND, SANDSTONE, SHALE } from '../../src/geology/materials';

const block = (material: number): ItemKind => ({ kind: 'block', material });
function cargo(...pairs: [number, number][]): Cargo {
  const c = new Cargo(Infinity);
  for (const [m, n] of pairs) for (let i = 0; i < n; i++) c.add(block(m), itemKg(block(m)));
  return c;
}

describe('the builder queue', () => {
  it('counts what the sources hold and how many it could make', () => {
    const a = cargo([REGOLITH, 3], [GRANITE, 2]), b = cargo([SAND, 2]);
    expect(available('brick', [a, b])).toBe(5);
    expect(canMake('brick', [a, b])).toBe(2);
    expect(canMake('cutStone', [a, b])).toBe(0);
    expect(canMake('cutStone', [cargo([SHALE, 4])])).toBe(4);
  });

  it('takes inputs when a job starts, from the sources in order, and makes a brick in 8 s', () => {
    const bag = cargo([REGOLITH, 1]), mule = cargo([SAND, 5]), hold = cargo([REGOLITH, 9]);
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(u.enqueue('brick', 2)).toBe(2);
    expect(bag.count(REGOLITH)).toBe(1); // queued, nothing taken yet
    expect(u.step(0, [bag, mule, hold])).toEqual([]);
    expect([bag.count(REGOLITH), mule.count(SAND), hold.count(REGOLITH)]).toEqual([0, 4, 9]);
    expect(u.job).toEqual({ recipe: 'brick', left: 8 });
    expect(u.queue).toEqual(['brick']);
    expect(u.step(8, [bag, mule, hold])).toEqual(['brick']);
    expect(u.tray.brick).toBe(1);
    // The next job started at once, from the mule.
    expect(mule.count(SAND)).toBe(2);
    expect(u.step(10, [bag, mule, hold])).toEqual(['brick']);
    expect(u.job).toBeNull();
    expect(u.tray.brick).toBe(2);
  });

  it('carries leftover time into the next job', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('cutStone', 3);
    expect(u.step(12, [cargo([SHALE, 3])])).toEqual(['cutStone', 'cutStone']);
    expect(u.job?.left).toBeCloseTo(3, 9);
  });

  it('keeps a job without inputs waiting, and lets a job with inputs go first', () => {
    const src = cargo([SHALE, 1]);
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('glass', 1);
    u.enqueue('cutStone', 1);
    u.step(1, [src]);
    expect(u.job?.recipe).toBe('cutStone');
    expect(u.queue).toEqual(['glass']);
    u.step(10, [src]);
    expect(u.job).toBeNull();
    expect(u.queue).toEqual(['glass']);
    src.add(block(SAND), itemKg(block(SAND)));
    src.add(block(REGOLITH), itemKg(block(REGOLITH)));
    u.step(0, [src]);
    expect(u.job?.recipe).toBe('glass'); // mixed inputs
    expect(src.empty()).toBe(true);
  });

  it('never takes part of a recipe', () => {
    const src = cargo([SAND, 1]);
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 1);
    u.step(5, [src]);
    expect(src.count(SAND)).toBe(1);
    expect(u.job).toBeNull();
  });

  it('holds at most queueMax jobs and clears the waiting ones', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(u.enqueue('brick', 1000)).toBe(T.base.builder.queueMax);
    expect(u.enqueue('brick', 1)).toBe(0);
    expect(u.clear()).toBe(T.base.builder.queueMax);
    expect(u.queue).toEqual([]);
  });

  it('moves the tray out as far as the containers take it', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.tray.brick = 3;
    u.tray.glass = 1;
    const got: number[] = [];
    let room = 3;
    const n = u.takeAll((item, kg) => {
      if (room <= 0 || item.kind !== 'block') return false;
      expect(kg).toBe(itemKg(item));
      room--;
      got.push(item.material);
      return true;
    });
    expect(n).toBe(3);
    expect(got).toEqual([BRICK, BRICK, BRICK]);
    expect(got).not.toContain(GLASS);
    expect(u.tray).toEqual({ brick: 0, glass: 1, cutStone: 0 });
    expect(u.trayCount()).toBe(1);
  });
});

describe('the builder unit as JSON', () => {
  it('keeps its place, queue, job and tray', () => {
    const u = new BuilderUnit(10, 2, -4, Math.PI);
    u.enqueue('glass', 2);
    u.job = { recipe: 'brick', left: 3.5 };
    u.tray.cutStone = 7;
    const back = BuilderUnit.fromJSON(JSON.parse(JSON.stringify(u.toJSON())));
    expect(back.toJSON()).toEqual(u.toJSON());
  });

  it('holds a job to its recipe time and rejects anything wrong', () => {
    const good = new BuilderUnit(1, 2, 3, 0).toJSON();
    expect(BuilderUnit.fromJSON({ ...good, job: { recipe: 'brick', left: 99 } }).job?.left).toBe(8);
    const bad = (o: unknown) => () => BuilderUnit.fromJSON(o);
    expect(bad({ ...good, v: 2 })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, x: NaN })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, queue: ['steel'] })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, job: { recipe: 'brick', left: -1 } })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, tray: { brick: 1.5, glass: 0, cutStone: 0 } })).toThrow('Builder unit is corrupt');
    expect(bad(null)).toThrow('Builder unit is corrupt');
  });
});

describe('where the builder is unloaded', () => {
  const lander = { x: 100, y: 10, z: 100 };

  it('stands 6 m out on the door side on flat ground, its front to the lander', () => {
    const s = builderSpot(() => 10, lander)!;
    expect([s.x, s.y, s.z]).toEqual([100, 10, 106]);
    expect(s.yaw).toBeCloseTo(Math.PI, 9);
  });

  it('moves to the nearest flatter cell, on the highest ground under it', () => {
    // 45° for x < 101.5, flat beyond.
    const s = builderSpot((x) => (x < 101.5 ? 10 + (101.5 - x) : 10), lander)!;
    expect(s.x).toBeGreaterThanOrEqual(102);
    expect(Math.hypot(s.x - 100, s.z - 106)).toBeLessThanOrEqual(T.base.builder.search + 1e-9);
    expect(s.y).toBe(10.5);
  });

  it('passes over a spot where it would not fit (the loading port there)', () => {
    const s = builderSpot(() => 10, lander, (p) => !(p.x === 100 && p.z === 106))!;
    expect([s.x, s.z]).not.toEqual([100, 106]);
    expect(Math.hypot(s.x - 100, s.z - 106)).toBeLessThanOrEqual(1 + 1e-9);
    expect(builderSpot(() => 10, lander, () => false)).toBeNull();
  });

  it('takes the least steep cell when none is under 20°, and none where no ground is known', () => {
    // 3:1 west of x = 100 and 1:1 east of it (39° under the box): the nearest box wholly east is the least steep.
    expect(builderSpot((x) => (x < 100 ? 3 * x : x), lander)).toMatchObject({ x: 101, y: 102, z: 106 });
    expect(builderSpot(() => NaN, lander)).toBeNull();
  });

  it('searches whole metres round the lander, kept landerClear from its real point, not the rounded one', () => {
    // Ground known only under a box at (101, 105): 5.10 m from (100, 100), 4.58 m from (100.45, 100.45).
    const ground = (x: number, z: number) => (Math.abs(x - 101) <= 1.01 && Math.abs(z - 105) <= 0.71 ? 10 : NaN);
    expect(builderSpot(ground, lander)).toMatchObject({ x: 101, z: 105 });
    expect(builderSpot(ground, { x: 100.45, y: 10, z: 100.45 })).toBeNull();
    expect(builderSpot(() => 10, { x: 100.45, y: 10, z: 100.45 })).toMatchObject({ x: 100, z: 106 });
  });
});

describe("what the builder's arm brings (machine arms design, 2)", () => {
  it('wants what its queued jobs lack, next job first, beyond what its input holds', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(u.wanted(REGOLITH)).toBe(-1);
    u.enqueue('brick', 1);
    u.enqueue('glass', 1);
    expect([u.wanted(REGOLITH), u.wanted(SANDSTONE), u.wanted(ICE)]).toEqual([0, 1, -1]);
    for (let i = 0; i < 2; i++) u.input.put.add(block(REGOLITH), itemKg(block(REGOLITH)));
    expect([u.wanted(REGOLITH), u.wanted(SAND)]).toEqual([1, 1]);
    for (let i = 0; i < 2; i++) u.input.put.add(block(SAND), itemKg(block(SAND)));
    expect([u.wanted(REGOLITH), u.wanted(SAND), u.wanted(SANDSTONE)]).toEqual([-1, -1, -1]);
  });

  it('starts jobs from its input before the other sources', () => {
    const u = new BuilderUnit(0, 0, 0, 0), hold = cargo([REGOLITH, 4]);
    u.input.put.add(block(SAND), itemKg(block(SAND)));
    u.enqueue('brick', 1);
    u.step(0, [u.input.put, hold]);
    expect(u.job?.recipe).toBe('brick');
    expect([u.input.count(), hold.count(REGOLITH)]).toEqual([0, 3]);
  });

  it('hands back what its arm brought after the tray once no job waits, and keeps its input as JSON', () => {
    const u = new BuilderUnit(0, 0, 0, 0), got: number[] = [];
    const into = (item: ItemKind) => (item.kind === 'block' ? (got.push(item.material), true) : false);
    u.tray.brick = 1;
    u.input.put.add(block(SAND), itemKg(block(SAND)));
    u.enqueue('glass', 1);
    expect(u.takeable()).toBe(1);
    expect(u.takeAll(into)).toBe(1);
    expect(got).toEqual([BRICK]);
    expect(u.takeable()).toBe(0);
    u.clear();
    expect(u.takeable()).toBe(1);
    expect(u.takeAll(into)).toBe(1);
    expect(u.takeable()).toBe(0);
    expect(got).toEqual([BRICK, SAND]);
    u.input.ride(0, block(REGOLITH), itemKg(block(REGOLITH)));
    expect(BuilderUnit.fromJSON(JSON.parse(JSON.stringify(u.toJSON()))).input.put.count(REGOLITH)).toBe(1);
    expect(BuilderUnit.fromJSON({ ...u.toJSON(), input: undefined }).input.count()).toBe(0);
    const pack = { v: 1, limitKg: null, stacks: [{ item: { kind: 'item', id: 'pack', pack: null }, count: 1, kg: 1, keep: false }] };
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), input: pack })).toThrow('Builder unit is corrupt');
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), input: { v: 9 } })).toThrow('Builder unit is corrupt');
  });
});

describe('builder jobs out by belt (conveyor belts, 10)', () => {
  it('queues jobs for the tray by default or for the belt, and flips a queued one', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(u.enqueue('brick', 2)).toBe(2);
    expect(u.enqueue('glass', 1, 'belt')).toBe(1);
    expect(u.queue).toEqual(['brick', 'brick', 'glass']);
    expect(u.out).toEqual(['tray', 'tray', 'belt']);
    u.flip(1);
    u.flip(2);
    expect(u.out).toEqual(['tray', 'belt', 'tray']);
    u.flip(7);
    expect(u.out).toEqual(['tray', 'belt', 'tray']);
    u.clear();
    expect([u.queue, u.out]).toEqual([[], []]);
  });

  it('puts a Belt job\'s block in the outbox, not the tray, and keeps queue and out in step as jobs start', () => {
    const u = new BuilderUnit(0, 0, 0, 0), src = cargo([GRAVEL, 4]);
    u.enqueue('glass', 1);
    u.enqueue('brick', 1, 'belt');
    u.enqueue('brick', 1);
    expect(u.step(8, [src])).toEqual(['brick']);
    expect([u.tray.brick, u.outbox.put.count(BRICK)]).toEqual([0, 1]);
    expect([u.queue, u.out]).toEqual([['glass'], ['tray']]);
    expect(u.job?.recipe).toBe('brick');
    u.step(8, [src]);
    expect([u.tray.brick, u.outbox.put.count(BRICK)]).toEqual([1, 1]);
  });

  it('hands back the outbox with Take all, after the tray', () => {
    const u = new BuilderUnit(0, 0, 0, 0), got: number[] = [];
    u.tray.glass = 1;
    u.outbox.put.add(block(BRICK), itemKg(block(BRICK)));
    u.outbox.put.add(block(BRICK), itemKg(block(BRICK)));
    u.enqueue('glass', 1);
    expect(u.takeable()).toBe(3);
    expect(u.takeAll((item) => (item.kind === 'block' ? (got.push(item.material), true) : false))).toBe(3);
    expect(got).toEqual([GLASS, BRICK, BRICK]);
    expect([u.takeable(), u.outbox.holds()]).toEqual([0, false]);
  });

  it('keeps out, the running job\'s out and the outbox through a save, and loads an older record as all tray', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 1, 'belt');
    u.enqueue('glass', 1);
    u.job = { recipe: 'cutStone', left: 2, out: 'belt' };
    u.outbox.put.add(block(BRICK), itemKg(block(BRICK)));
    const back = BuilderUnit.fromJSON(JSON.parse(JSON.stringify(u.toJSON())));
    expect([back.out, back.job, back.outbox.put.count(BRICK)]).toEqual([['belt', 'tray'], { recipe: 'cutStone', left: 2, out: 'belt' }, 1]);
    expect(back.toJSON()).toEqual(u.toJSON());
    const old = { ...u.toJSON(), out: undefined, outbox: undefined, job: null };
    const o = BuilderUnit.fromJSON(old);
    expect([o.out, o.outbox.holds()]).toEqual([['tray', 'tray'], false]);
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), out: ['belt'] })).toThrow('Builder unit is corrupt');
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), out: ['belt', 'up'] })).toThrow('Builder unit is corrupt');
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), job: { recipe: 'brick', left: 1, out: 'up' } })).toThrow('Builder unit is corrupt');
    const pack = { v: 1, limitKg: null, stacks: [{ item: { kind: 'item', id: 'pack', pack: null }, count: 1, kg: 1, keep: false }] };
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), outbox: pack })).toThrow('Builder unit is corrupt');
  });

  it('counts blocks on their way as held when it says what it wants', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 1);
    expect(u.wanted(REGOLITH, [REGOLITH], 1)).toBe(0);
    expect(u.wanted(REGOLITH, [REGOLITH, SAND], 2)).toBe(-1);
    expect(u.wanted(REGOLITH, [REGOLITH, SAND], 1)).toBe(0);
    expect(u.wanted(REGOLITH, [ICE, ICE], 2)).toBe(0);
  });
});

describe('where the builder takes blocks from (base part 1b, 3)', () => {
  const reach = 8;
  const supplies = (beside: boolean, muleDist: number) => ({
    bag: cargo([SAND, 2]), beside, mule: cargo([REGOLITH, 1]), muleDist, hold: cargo(), holdDist: 100,
  });

  it('takes from the backpack and the mule while you stand beside it with the mule near', () => {
    const input = cargo(), s = supplies(true, 5);
    expect(builderSources(input, s, reach)).toEqual([input, s.bag, s.mule]);
  });

  it('leaves the mule alone while you are away from it, so a block F puts in the mule stays there', () => {
    // The user's report: a block picked up into the mule near the builder went into a waiting Belt job and out on a belt.
    const u = new BuilderUnit(0, 0, 0, 0), s = supplies(false, 5);
    s.mule.add(block(REGOLITH), itemKg(block(REGOLITH)));
    u.enqueue('brick', 1, 'belt');
    const src = builderSources(u.input.put, s, reach);
    expect(src).not.toContain(s.mule);
    u.step(8, src);
    expect([s.mule.count(REGOLITH), u.outbox.put.count(BRICK), u.queue]).toEqual([2, 0, ['brick']]);
  });

  it('never takes from a mule out of its reach, nor from the hold out of landerReach', () => {
    const input = cargo(), s = supplies(true, reach + 0.1);
    expect(builderSources(input, s, reach)).toEqual([input, s.bag]);
    expect(builderSources(input, { ...s, holdDist: T.base.builder.landerReach }, reach)).toEqual([input, s.bag, s.hold]);
  });
});
