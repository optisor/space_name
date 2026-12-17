import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import {
  Base, LIFT_HERE, LIFT_UNEVEN, ON_WIRE, blockRefusal, digRefusal, pickPiece, pickPieceInSight, inSight, plan, planBelt, planHatch, planLamp, planLift, planPole, planUpBelt,
  takeBackRefusal, wireClear, type LiftEnv, type PlaceEnv,
} from '../../src/game/base';
import { LiftCage, liftStops, liftTop, nearestStop } from '../../src/game/lift';
import type { Solidity } from '../../src/game/player';
import { EMPTY, type CellAt } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

/**
 * Ground under y = 0, a shaft at (0, z 0) from y = -10 up, and whatever cells are listed dug (open) or filled (closed).
 */
function shaft(dug: string[] = [], filled: string[] = [], depth = 10) {
  const d = new Set(dug), f = new Set(filled);
  const open = (x: number, y: number, z: number): boolean => {
    const k = key(x, y, z);
    if (f.has(k)) return false;
    if (d.has(k)) return true;
    if (x === 0 && z === 0 && y >= -depth) return true;
    return y >= 0;
  };
  return { open, dug: d, filled: f };
}
const lenv = (open: (x: number, y: number, z: number) => boolean, o: Partial<LiftEnv> = {}): LiftEnv =>
  ({ open, surface: () => 0, short: () => null, lander: { x: 0, y: 0, z: 0 }, ...o });
/** A tunnel off the shaft along +x at floor height y, 2 cells high and n long. */
const tunnel = (y: number, n = 4, h = 2): string[] =>
  Array.from({ length: n }, (_, i) => Array.from({ length: h }, (_, k) => key(i + 1, y + k, 0))).flat();

describe('liftStops', () => {
  const run = { x: 0, z: 0, y0: -10, y1: 0 };

  it('stops at the bottom, every tunnel off the shaft, and the top, flush with the ground', () => {
    const w = shaft(tunnel(-7));
    expect(liftStops(run, w.open)).toEqual([-10, -7, 0]);
  });

  it('a tunnel 3 cells tall is one stop, and one opening at the bottom adds none', () => {
    expect(liftStops(run, shaft(tunnel(-7, 4, 3)).open)).toEqual([-10, -7, 0]);
    expect(liftStops(run, shaft(tunnel(-10)).open)).toEqual([-10, 0]);
  });

  it('in a 2 by 2 shaft, the open column beside it is no stop', () => {
    const wide = (x: number, y: number, z: number) => ((x === 0 || x === 1) && (z === 0 || z === 1) && y >= -10) || y >= 0;
    expect(liftStops(run, wide)).toEqual([-10, 0]);
    expect(planLift(new Base(), { x: 0, y: -10, z: 0 }, lenv(wide))).toMatchObject({ x: 0, z: 0, y0: -10, y1: 0, why: null });
  });

  it('finds a tunnel dug later, and drops one filled', () => {
    const w = shaft(tunnel(-7));
    for (const k of tunnel(-4)) w.dug.add(k);
    expect(liftStops(run, w.open)).toEqual([-10, -7, -4, 0]);
    // Filling the tunnel's mouth (both cells beside the shaft) ends that stop.
    w.filled.add(key(1, -7, 0));
    w.filled.add(key(1, -6, 0));
    expect(liftStops(run, w.open)).toEqual([-10, -4, 0]);
  });

  it('needs headroom: a side cell with the cell above it closed is no stop', () => {
    const w = shaft([key(-1, -5, 0)]);
    expect(liftStops(run, w.open)).toEqual([-10, 0]);
    w.dug.add(key(-1, -4, 0));
    expect(liftStops(run, w.open)).toEqual([-10, -5, 0]);
  });

  it('picks the nearest stop', () => {
    expect(nearestStop([-10, -7, 0, 1], -8.9)).toBe(-10);
    expect(nearestStop([-10, -7, 0, 1], -8.4)).toBe(-7);
    expect(nearestStop([-10, -7, 0, 1], 5)).toBe(1);
  });
});

describe('LiftCage', () => {
  it(`moves at ${T.lift.speed} m/s toward its target and stops exactly on it`, () => {
    const c = new LiftCage(-10);
    expect(c.step(0.5, true)).toBe(0);
    c.target = -7;
    expect(c.step(0.5, true)).toBeCloseTo(T.lift.speed * 0.5, 9);
    expect(c.y).toBeCloseTo(-9, 9);
    let n = 0;
    while (c.target !== null && n++ < 1000) c.step(1 / 60, true);
    expect(c.y).toBe(-7);
    expect(c.target).toBeNull();
    // And down.
    c.target = -10;
    expect(c.step(1, true)).toBeCloseTo(-2, 9);
    expect(c.step(1, true)).toBeCloseTo(-1, 9);
    expect(c.y).toBe(-10);
    expect(c.target).toBeNull();
  });

  it('does not move unpowered', () => {
    const c = new LiftCage(0);
    c.target = 1;
    expect(c.step(1, false)).toBe(0);
    expect(c.y).toBe(0);
    expect(c.target).toBe(1);
  });
});

describe('planLift', () => {
  it('lays from the shaft floor to flush with the ground, the cage\'s room over it, and building takes it from the kit', () => {
    const base = new Base();
    const p = planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open));
    expect(p).toEqual({ kind: 'lift', x: 0, z: 0, y0: -10, y1: 0, why: null });
    // A tunnel part way up, under rock, is not the top.
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft(tunnel(-7)).open)).y1).toBe(0);
    base.build(p, true);
    expect(base.lifts).toEqual([{ id: 1, x: 0, z: 0, y0: -10, y1: 0, cage: -10, fromKit: true }]);
    expect(base.kit.lift).toBe(STARTER_KIT.lift - 1);
    expect(liftTop(base.lifts[0])).toBe(Math.ceil(T.lift.cageHeight) - 1);
    expect(base.liftAt(0, -10, 0)).toBe(base.lifts[0]);
    expect(base.liftAt(0, 2, 0)).toBe(base.lifts[0]);
    expect(base.liftAt(0, 3, 0)).toBeNull();
    expect(base.liftAt(0, -11, 0)).toBeNull();
    // A second one in the same shaft is blocked.
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open)).why).toBe('Blocked');
  });

  it('needs an open floor cell on ground, and an open run', () => {
    const base = new Base();
    expect(planLift(base, { x: 0, y: -11, z: 0 }, lenv(shaft().open)).why).toBe('Blocked');
    expect(planLift(base, { x: 0, y: -9, z: 0 }, lenv(shaft().open)).why).toBe('Needs ground under it');
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft([], [key(0, -3, 0)]).open)).why).toBe('Blocked');
    // The cage's room over the top must be open too.
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft([], [key(0, 1, 0)]).open)).why).toBe('Blocked');
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft([], [key(0, 2, 0)]).open)).why).toBe('Blocked');
  });

  it('in a shaft dug from a quarry floor, tops out at the quarry floor', () => {
    // A quarry 10 deep over x, z in -5..5; the shaft goes on down from its floor (y -10) to y -20.
    const quarry = (x: number, y: number, z: number): boolean => {
      if (Math.abs(x) <= 5 && Math.abs(z) <= 5 && y >= -10) return true;
      if (x === 0 && z === 0 && y >= -20) return true;
      return y >= 0;
    };
    expect(planLift(new Base(), { x: 0, y: -20, z: 0 }, lenv(quarry))).toMatchObject({ y0: -20, y1: -10, why: null });
  });

  it('starts one up on partial ground fuller than a belt takes, and refuses less full', () => {
    const base = new Base();
    const filled = shaft([], [key(0, -10, 0)]);
    const full = planLift(base, { x: 0, y: -10, z: 0 }, lenv(filled.open, { floorAt: (c) => (c.y === -10 ? 0.9 : null) }));
    expect(full).toMatchObject({ y0: -9, y1: 0, why: null });
    const low = planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open, { floorAt: (c) => (c.y === -10 ? 0.3 : null) }));
    expect(low.why).toBe(LIFT_UNEVEN);
  });

  it('is refused too tall, and out of a shaft under 2 m deep', () => {
    const base = new Base();
    const deep = shaft([], [], 45);
    expect(planLift(base, { x: 0, y: -45, z: 0 }, lenv(deep.open)).why).toBe('Too tall for a lift');
    // 40 cells: y0 -39 up to y1 0.
    expect(planLift(base, { x: 0, y: -39, z: 0 }, lenv(shaft([], [], 39).open)).why).toBeNull();
    expect(planLift(base, { x: 0, y: -40, z: 0 }, lenv(shaft([], [], 40).open)).why).toBe('Too tall for a lift');
    // On the surface, and in a 1 m pit.
    expect(planLift(base, { x: 5, y: 0, z: 5 }, lenv(shaft().open)).why).toBe('Lay it at the bottom of a shaft');
    expect(planLift(base, { x: 0, y: -1, z: 0 }, lenv(shaft([], [], 1).open)).why).toBe('Lay it at the bottom of a shaft');
    expect(planLift(base, { x: 0, y: -2, z: 0 }, lenv(shaft([], [], 2).open)).why).toBeNull();
  });

  it('is refused on a belt, a pole, a lamp or a hatch in its run, on a wire, and when the kit is out', () => {
    const w = shaft();
    const belt = new Base();
    belt.addBelt({ x: 0, y: -10, z: 0, dir: 0, fromKit: true });
    expect(planLift(belt, { x: 0, y: -10, z: 0 }, lenv(w.open)).why).toBe('Blocked');
    const up = new Base();
    up.addBelt({ x: 0, y: -4, z: 0, dir: 0, fromKit: true, up: true });
    expect(planLift(up, { x: 0, y: -10, z: 0 }, lenv(w.open)).why).toBe('Blocked');
    const lamp = new Base();
    lamp.addLamp({ kind: 'lamp', x: 0, y: -5, z: 0, fromKit: true, face: 2 });
    expect(planLift(lamp, { x: 0, y: -10, z: 0 }, lenv(w.open)).why).toBe('Blocked');
    const pole = new Base();
    pole.addPole({ x: 0, y: 0, z: 0, bracket: true, fromKit: true, face: 2 });
    expect(planLift(pole, { x: 0, y: -10, z: 0 }, lenv(w.open)).why).toBe('Blocked');
    const hatch = new Base();
    hatch.addHatch({ x: 0, y: 0, z: 0, dir: 0, fromKit: true });
    expect(planLift(hatch, { x: 0, y: -10, z: 0 }, lenv(w.open)).why).toBe('Blocked');
    // A wire 1.9 m up across the shaft's mouth.
    const wired = new Base();
    const a = wired.addPole({ x: -3, y: 0, z: 0, bracket: false, fromKit: true }), b = wired.addPole({ x: 3, y: 0, z: 0, bracket: false, fromKit: true });
    wired.addWire(a.id, b.id);
    expect(planLift(wired, { x: 0, y: -10, z: 0 }, lenv(w.open)).why).toBe(ON_WIRE);
    expect(planLift(new Base(), { x: 0, y: -10, z: 0 }, lenv(w.open, { short: (k) => (k === 'lift' ? 'None left in the kit' : null) })).why)
      .toBe('None left in the kit');
  });

  it('is refused in a machine\'s footprint', () => {
    const base = new Base();
    base.add({ kind: 'generator', x: 0.5, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open)).why).toBe('Blocked');
  });
});

describe('the lift in the base', () => {
  const FAR = { x: -60, y: 0, z: -60 };
  /** A base with a lift from (0, -10, 0) to (0, 1, 0). */
  const withLift = () => {
    const base = new Base();
    base.build(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open)), true);
    return base;
  };
  const shaftCells: CellAt = (x, y, z) => (shaft().open(x, y, z) ? EMPTY : BASALT);
  const benv = { world: shaftCells, lander: FAR, bodies: [], short: () => null };
  const penv = { open: shaft().open, short: () => null };

  it('refuses a block, a belt, an upright belt, a pole, a lamp and a hatch in a lift cell', () => {
    const base = withLift();
    expect(LIFT_HERE).toBe('The lift runs there');
    expect(blockRefusal(base, { x: 0, y: -4, z: 0 })).toBe(LIFT_HERE);
    // The cage's room over the top stop is the lift's too.
    expect(blockRefusal(base, { x: 0, y: 1, z: 0 })).toBe(LIFT_HERE);
    expect(blockRefusal(base, { x: 0, y: 2, z: 0 })).toBe(LIFT_HERE);
    expect(blockRefusal(base, { x: 0, y: 3, z: 0 })).toBeNull();
    expect(planBelt(base, { x: 0, y: -10, z: 0 }, 0, benv).why).toBe(LIFT_HERE);
    expect(planUpBelt(base, { x: 0, y: -10, z: 0 }, 0, benv).why).toBe(LIFT_HERE);
    expect(planPole(base, { x: 0, y: -10, z: 0 }, penv).why).toBe(LIFT_HERE);
    expect(planLamp(base, 'lamp', { x: 0, y: -5, z: 0 }, penv).why).toBe(LIFT_HERE);
    expect(planHatch(base, { x: 0, y: -10, z: 0 }, 0, benv).why).toBe(LIFT_HERE);
    expect(planHatch(base, { x: 0, y: 0, z: 0 }, 0, benv).why).toBe(LIFT_HERE);
  });

  it('refuses a machine over the shaft', () => {
    const base = withLift();
    const flat: Solidity = (_x, y) => -y;
    const env: PlaceEnv = { world: flat, lander: FAR, bodies: [], short: () => null };
    expect(plan(base, 'generator', { x: 0.5, y: 0, z: 0.5 }, 0, env).why).toBe(LIFT_HERE);
    expect(plan(base, 'generator', { x: 6.5, y: 0, z: 0.5 }, 0, env).why).toBeNull();
  });

  it('keeps no wire through its cells, and keeps the block under its bottom', () => {
    const base = withLift();
    expect(wireClear(base, { x: -3, y: -5.5, z: 0.5 }, { x: 3, y: -5.5, z: 0.5 }, { open: () => true, short: () => null })).toBe(false);
    expect(wireClear(base, { x: -3, y: 2.5, z: 0.5 }, { x: 3, y: 2.5, z: 0.5 }, { open: () => true, short: () => null })).toBe(false);
    expect(wireClear(base, { x: -3, y: 3.5, z: 0.5 }, { x: 3, y: 3.5, z: 0.5 }, { open: () => true, short: () => null })).toBe(true);
    expect(base.protects({ x: 0, y: -11, z: 0 })).toBe(true);
    expect(digRefusal(base, { x: 0, y: -11, z: 0 })).toBe('The lift stands on it');
    // Its walls may be dug: that is how stops are made.
    expect(base.protects({ x: 1, y: -5, z: 0 })).toBe(false);
  });

  it('is refused out of the lander\'s range', () => {
    expect(planLift(new Base(), { x: 0, y: -10, z: 0 }, lenv(shaft().open, { lander: { x: T.base.range + 2, y: 0, z: 0.5 } })).why)
      .toBe('Too far from the lander');
  });

  it('is not picked through the ground: rock nearer along the view than its run hides it', () => {
    const base = withLift(), eye = { x: 2.5, y: -5.5, z: 0.5 }, dir = { x: -1, y: 0, z: 0 };
    // The run's side is met 1.5 m along.
    expect(pickPieceInSight(base, eye, dir, 12, Infinity)).toEqual({ kind: 'lift', lift: base.lifts[0] });
    expect(pickPieceInSight(base, eye, dir, 12, 1.6)).toEqual({ kind: 'lift', lift: base.lifts[0] });
    expect(pickPieceInSight(base, eye, dir, 12, 0.5)).toBeNull();
    // The same for any piece: a belt metre behind a wall.
    const belts = new Base();
    belts.addBelt({ x: 0, y: 0, z: 0, dir: 0, fromKit: true });
    const at = { x: 0.5, y: 0.1, z: 5 }, ahead = { x: 0, y: 0, z: -1 };
    expect(pickPieceInSight(belts, at, ahead, 12, Infinity)?.kind).toBe('belt');
    expect(pickPieceInSight(belts, at, ahead, 12, 2)).toBeNull();
    expect(inSight(4, 4)).toBe(true);
    expect(inSight(4.5, 4)).toBe(false);
  });

  it('is picked and taken back into the kit, but not from inside it', () => {
    const base = withLift();
    const hit = pickPiece(base, { x: 2.5, y: -5.5, z: 0.5 }, { x: -1, y: 0, z: 0 }, 5);
    expect(hit).toEqual({ kind: 'lift', lift: base.lifts[0] });
    expect(pickPiece(base, { x: 0.5, y: -9, z: 0.5 }, { x: 1, y: 0, z: 0 }, 5)).toBeNull();
    expect(takeBackRefusal(base, hit!, { x: 2.5, y: -5.5, z: 0.5 })).toBeNull();
    expect(takeBackRefusal(base, hit!, { x: 0.5, y: -8.5, z: 0.5 })).toBe('You are in the lift');
    expect(base.takeBack(hit!)).toEqual({ kind: 'lift', fromKit: true });
    expect(base.lifts).toEqual([]);
    expect(base.kit.lift).toBe(STARTER_KIT.lift);
  });

  it('is saved and loaded; a cage saved mid-move loads at the nearest whole metre in its run', () => {
    const base = withLift();
    base.lifts[0].cage = -6;
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.lifts).toEqual([{ id: 1, x: 0, z: 0, y0: -10, y1: 0, cage: -6, fromKit: true }]);
    const back = Base.fromJSON(j);
    expect(back.lifts).toEqual(base.lifts);
    expect(back.toJSON()).toEqual(base.toJSON());
    j.lifts[0].cage = -6.6;
    expect(Base.fromJSON(j).lifts[0].cage).toBe(-7);
    j.lifts[0].cage = 7;
    expect(Base.fromJSON(j).lifts[0].cage).toBe(0);
    j.lifts[0].cage = -20;
    expect(Base.fromJSON(j).lifts[0].cage).toBe(-10);
  });

  it('throws on a bad lift in a save, and an old save has none, its kit counting the lifts placed', () => {
    const base = withLift();
    const good = () => JSON.parse(JSON.stringify(base.toJSON()));
    const bads: ((l: Record<string, unknown>) => void)[] = [
      (l) => (l.x = 0.5), (l) => (l.y1 = -10), (l) => (l.y1 = -12), (l) => (l.cage = 'x'), (l) => (l.cage = Infinity),
      (l) => delete l.fromKit, (l) => (l.id = 999),
    ];
    for (const f of bads) {
      const j = good();
      f(j.lifts[0]);
      expect(() => Base.fromJSON(j)).toThrow('Base is corrupt');
    }
    const two = good();
    // A second lift sharing the first's cells.
    two.nextId = 10;
    two.lifts.push({ ...two.lifts[0], id: 5, y0: -4, y1: 3 });
    expect(() => Base.fromJSON(two)).toThrow('Base is corrupt');
    // One standing on the first's cage room (its top stop 0, room up to 2).
    two.lifts[1] = { ...two.lifts[0], id: 5, y0: 2, y1: 6 };
    expect(() => Base.fromJSON(two)).toThrow('Base is corrupt');
    const notArray = good();
    notArray.lifts = {};
    expect(() => Base.fromJSON(notArray)).toThrow('Base is corrupt');
    const old = good();
    delete old.lifts;
    delete old.kit.lift;
    const b = Base.fromJSON(old);
    expect(b.lifts).toEqual([]);
    expect(b.kit.lift).toBe(STARTER_KIT.lift);
    const kitless = good();
    delete kitless.kit.lift;
    expect(Base.fromJSON(kitless).kit.lift).toBe(STARTER_KIT.lift - 1);
  });
});
