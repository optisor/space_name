import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE, BASALT } from '../../src/geology/materials';
import { BeltNet } from '../../src/game/belts';
import {
  Base, ON_WIRE, TIPS_OUT, blockRefusal, planBelt, planLamp, planPole, planUpBelt, takeBackRefusal,
  type Belt, type BeltEnv, type Dir, type PowerEnv,
} from '../../src/game/base';
import { EMPTY, type CellAt } from '../../src/game/rooms';
import { Drops } from '../../src/voxel/drops';
import type { Vec3 } from '../../src/voxel/solidity';

let nextId = 1;
const belt = (x: number, y: number, z: number, dir: Dir, up = false): Belt =>
  ({ id: nextId++, x, y, z, dir, fromKit: true, floor: 0, ...(up ? { up: true } : {}) });
/** Upright metres from (x, y0, z) up, n of them, facing dir. */
const column = (x: number, y0: number, z: number, n: number, dir: Dir): Belt[] => Array.from({ length: n }, (_, k) => belt(x, y0 + k, z, dir, true));
const world = () => ({ drops: new Drops((_x, y) => (y < -5 ? 1 : -1), 1.6), net: new BeltNet() });
const FRAME = 1 / 60;
/** Steps n frames (rounded to a whole number). */
const frames = (net: BeltNet, drops: Drops, n: number) => {
  for (let k = 0; k < Math.round(n); k++) net.step(FRAME, drops);
};
const put = (drops: Drops, at: Vec3 = { x: 0, y: 0, z: 0 }, key = 7) => drops.putHeld('block', GRANITE, 0, 0, at, key);
const H = T.belts.height, HALF = T.blockDig.dropSize / 2;

describe('upright belts in the belt network', () => {
  it('carries a rider up a column of three, 1 m per metre, and onto the belt one cell up and forward', () => {
    const { drops, net } = world();
    // A feeder at x 0, the column at x 1 (y 0..2), the hand-over belt at (2, 3) and one more after it.
    net.load([belt(0, 0, 0, 1), ...column(1, 0, 0, 3, 1), belt(2, 3, 0, 1), belt(3, 3, 0, 1)], drops);
    expect([0, 1, 2, 3, 4].map((i) => net.next(i))).toEqual([1, 2, 3, 4, 5]);
    const d = put(drops);
    expect(net.accept(d, 0, 7)).toBe(true);
    frames(net, drops, 60 * 1.5 / T.belts.speed);
    // Half way up the bottom metre.
    expect(net.riderAt(1)).toBe(d);
    expect(d.x).toBeCloseTo(1.5, 6);
    expect(d.y).toBeCloseTo(0.5 + H + HALF, 3);
    frames(net, drops, 60 / T.belts.speed);
    expect(net.riderAt(2)).toBe(d);
    expect(d.y).toBeCloseTo(1.5 + H + HALF, 3);
    // At the top metre, it rises to the lip, then tips forward onto the hand-over belt.
    frames(net, drops, 60 * 1.1 / T.belts.speed);
    expect(net.riderAt(3)).toBe(d);
    expect(d.y).toBeCloseTo(3 + H + HALF, 3);
    expect(d.x).toBeCloseTo(1.5, 6);
    frames(net, drops, 60 * 0.6 / T.belts.speed);
    expect(net.riderAt(4)).toBe(d);
    expect(d.x).toBeGreaterThan(2.5);
    expect(d.y).toBeCloseTo(3 + H + HALF, 3);
    frames(net, drops, 300);
    expect(net.endRider(5)).toBe(d);
  });

  it('holds a rider at the top of a column with no hand-over belt, the next a metre below', () => {
    const { drops, net } = world();
    net.load(column(0, 0, 0, 3, 1), drops);
    expect(net.isEnd(2)).toBe(true);
    const a = put(drops), b = put(drops, { x: 0, y: 0, z: 0 }, 8);
    expect(net.accept(a, 0, 7)).toBe(true);
    let k = 0;
    while (net.taken(0) && k++ < 600) frames(net, drops, 1);
    expect(net.accept(b, 0, 8)).toBe(true);
    frames(net, drops, 600);
    expect(net.endRider(2)).toBe(a);
    expect(net.riderAt(1)).toBe(b);
    expect(a.y).toBeCloseTo(2 + H + HALF, 3);
    expect(a.y - b.y).toBeCloseTo(1, 1);
    const y = b.y;
    frames(net, drops, 120);
    expect(b.y).toBe(y);
  });

  it("takes an arm's put onto a column's bottom", () => {
    const { drops, net } = world();
    net.load(column(4, 2, 6, 2, 0), drops);
    expect(net.isStart(0)).toBe(true);
    expect(net.isStart(1)).toBe(false);
    expect(net.top(0, { x: 0, y: 0, z: 0 })).toEqual({ x: 4.5, y: 2 + H, z: 6.5 });
    expect(net.surface(0, 0.5)).toBeCloseTo(2 + H, 9);
    expect(net.isRamp(0)).toBe(false);
    const d = put(drops);
    expect(net.accept(d, 0, 7)).toBe(true);
    expect(d.y).toBeCloseTo(2 + H + HALF, 9);
    expect(net.accept(put(drops), 1, 7)).toBe(false);
  });

  it("links a flat belt only into a column's bottom, at the same height, from any side", () => {
    const net = new BeltNet();
    // Into the bottom from behind, into a middle metre, from a step below, and head-on into the column's facing.
    net.rebuild([...column(1, 0, 0, 3, 3), belt(0, 0, 0, 1), belt(0, 1, 0, 1), belt(1, -1, 1, 2)]);
    expect(net.next(3)).toBe(0);
    expect(net.next(4)).toBe(-1);
    expect(net.next(5)).toBe(-1);
    // The top metre has no flat belt one up and forward (facing −x): an end.
    expect(net.next(2)).toBe(-1);
  });
});

describe('upright belts in the base', () => {
  const ground: CellAt = (_x, y) => (y < 0 ? BASALT : EMPTY);
  const benv = (o: Partial<BeltEnv> = {}): BeltEnv => ({ world: ground, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
  const penv: PowerEnv = { open: (_x, y) => y >= 0, short: () => null };

  it('saves and loads up, and an old save loads flat with its kit counts', () => {
    const base = new Base();
    base.build(planUpBelt(base, { x: 10, y: 0, z: 10 }, 1, benv()), true);
    base.addBelt({ x: 12, y: 0, z: 10, dir: 1, fromKit: false });
    expect(base.kit.upbelt).toBe(STARTER_KIT.upbelt - 1);
    expect(base.kit.belt).toBe(STARTER_KIT.belt);
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.belts[0].up).toBe(true);
    expect('up' in j.belts[1]).toBe(false);
    const back = Base.fromJSON(j);
    expect(back.belts.map((b) => !!b.up)).toEqual([true, false]);
    expect(back.kit.upbelt).toBe(STARTER_KIT.upbelt - 1);
    // An older record: no up marks, no upright belt or lift counts.
    delete j.belts[0].up;
    delete j.kit.upbelt;
    delete j.kit.lift;
    const old = Base.fromJSON(j);
    expect(old.belts.every((b) => !b.up)).toBe(true);
    expect(old.kit.upbelt).toBe(STARTER_KIT.upbelt);
    expect(old.kit.lift).toBe(STARTER_KIT.lift);
    j.belts[0].up = 1;
    expect(() => Base.fromJSON(j)).toThrow('Base is corrupt');
  });

  it('takes an upright metre back into its own count, the top one first', () => {
    const base = new Base();
    base.build(planUpBelt(base, { x: 10, y: 0, z: 10 }, 1, benv()), true);
    base.build(planUpBelt(base, { x: 10, y: 1, z: 10 }, 1, benv()), true);
    expect(base.kit.upbelt).toBe(STARTER_KIT.upbelt - 2);
    const [low, high] = base.belts;
    expect(takeBackRefusal(base, { kind: 'belt', belt: low }, { x: 0, y: 1, z: 0 })).toBe('Take the metres above it back first');
    expect(takeBackRefusal(base, { kind: 'belt', belt: high }, { x: 0, y: 1, z: 0 })).toBeNull();
    expect(base.takeBack({ kind: 'belt', belt: high })).toEqual({ kind: 'upbelt', fromKit: true });
    expect(base.kit.upbelt).toBe(STARTER_KIT.upbelt - 1);
    expect(base.kit.belt).toBe(STARTER_KIT.belt);
  });

  it('plans a metre on a floor or on another metre, never in open air', () => {
    const base = new Base(), cell = { x: 10, y: 0, z: 10 };
    expect(planUpBelt(base, cell, 2, benv())).toEqual({ kind: 'belt', x: 10, y: 0, z: 10, dir: 2, floor: 0, up: true, why: null });
    expect(planUpBelt(base, { x: 10, y: 5, z: 10 }, 0, benv()).why).toBe('Needs ground under it');
    expect(planUpBelt(base, { x: 10, y: -1, z: 10 }, 0, benv()).why).toBe('Blocked');
    expect(planUpBelt(base, cell, 0, benv({ short: (k) => (k === 'upbelt' ? 'None left' : null) })).why).toBe('None left');
    base.build(planUpBelt(base, cell, 2, benv()), true);
    expect(planUpBelt(base, cell, 0, benv()).why).toBe('Blocked');
    expect(planUpBelt(base, { x: 10, y: 1, z: 10 }, 0, benv()).why).toBeNull();
    expect(planUpBelt(base, { x: 10, y: 2, z: 10 }, 0, benv()).why).toBe('Needs ground under it');
    // Not in a flat belt's cell, nor standing on one.
    base.addBelt({ x: 14, y: 0, z: 10, dir: 1, fromKit: false });
    expect(planUpBelt(base, { x: 14, y: 0, z: 10 }, 0, benv()).why).toBe('Blocked');
    expect(planUpBelt(base, { x: 14, y: 1, z: 10 }, 0, benv()).why).toBe('Needs ground under it');
    // Its headroom must be open.
    const roofed: CellAt = (x, y, z) => (y < 0 || (x === 16 && y === 1 && z === 10) ? BASALT : EMPTY);
    expect(planUpBelt(base, { x: 16, y: 0, z: 10 }, 0, benv({ world: roofed })).why).toBe('No room above it');
    // The block under a column's bottom metre is kept.
    expect(base.protects({ x: 10, y: -1, z: 10 })).toBe(true);
  });

  it('refuses a metre on a power wire', () => {
    const base = new Base();
    // A wire 1.9 m up along z 0.5 from x 20.5 to 28.5, over a block at (24, 0, 0).
    const a = base.addPole({ x: 20, y: 0, z: 0, bracket: false, fromKit: true }).id;
    const b = base.addPole({ x: 28, y: 0, z: 0, bracket: false, fromKit: true }).id;
    base.addWire(a, b);
    const w: CellAt = (x, y, z) => (y < 0 || (x === 24 && y === 0 && z === 0) ? BASALT : EMPTY);
    expect(planUpBelt(base, { x: 24, y: 1, z: 0 }, 0, benv({ world: w })).why).toBe(ON_WIRE);
    // Under the wire, its headroom would be the wire's cell.
    expect(planUpBelt(base, { x: 24, y: 0, z: 0 }, 0, benv()).why).toBe(ON_WIRE);
    // And in a pole's cells.
    expect(planUpBelt(base, { x: 20, y: 0, z: 0 }, 0, benv()).why).toBe('Blocked');
  });

  it('keeps the cell over the top metre free for what tips out', () => {
    const base = new Base();
    base.build(planUpBelt(base, { x: 10, y: 0, z: 10 }, 1, benv()), true);
    const tip = { x: 10, y: 1, z: 10 };
    expect(TIPS_OUT).toBe('An upright belt tips out there');
    expect(planBelt(base, tip, 1, benv()).why).toBe(TIPS_OUT);
    expect(blockRefusal(base, tip)).toBe(TIPS_OUT);
    expect(planPole(base, tip, penv).why).toBe(TIPS_OUT);
    expect(planLamp(base, 'lamp', tip, penv).why).toBe(TIPS_OUT);
    // The hand-over cell in front of it takes a belt.
    expect(planBelt(base, { x: 11, y: 1, z: 10 }, 1, benv({ world: (x, y, z) => (y < 1 || (x === 11 && y === 0 && z === 10) ? BASALT : EMPTY) })).why).toBeNull();
    // One more metre goes there, and the cell over it is the new tip-out.
    expect(planUpBelt(base, tip, 1, benv()).why).toBeNull();
    base.build(planUpBelt(base, tip, 1, benv()), true);
    expect(blockRefusal(base, tip)).toBe("Can't place a block on a belt");
    expect(blockRefusal(base, { x: 10, y: 2, z: 10 })).toBe(TIPS_OUT);
  });
});
