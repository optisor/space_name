import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import {
  Base, LIFT_HERE, LIFT_UNEVEN, ON_WIRE, blockRefusal, digRefusal, pickPiece, pickPieceInSight, inSight, plan, planBelt, planHatch, planLamp, planLift, planPole, planUpBelt,
  NEW_NODE, insideLift, liftCorner, liftSocket, takeBackRefusal, wireClear, wireHits, wirePoint, type LiftEnv, type PlaceEnv,
} from '../../src/game/base';
import { LiftCage, liftSides, liftStops, liftTop, nearestStop, towerTop } from '../../src/game/lift';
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

  it('counts its idle time from 0, set back to 0 by a target and by moving (equipment screens)', () => {
    const c = new LiftCage(0);
    expect(c.idle).toBe(0);
    c.idle = 5;
    c.target = 3;
    expect(c.idle).toBe(0);
    c.idle = 2;
    c.step(0.1, true);
    expect(c.idle).toBe(0);
  });

  it('is departing from a target set while still until its first move; a new target on the way is not a departure', () => {
    const c = new LiftCage(0);
    expect(c.departing).toBe(false);
    c.target = 3;
    expect(c.departing).toBe(true);
    c.step(1, false);
    expect(c.departing).toBe(true);
    c.step(0.1, true);
    expect(c.departing).toBe(false);
    c.target = 5;
    expect(c.departing).toBe(false);
    c.target = null;
    c.target = 2;
    expect(c.departing).toBe(true);
    c.target = null;
    expect(c.departing).toBe(false);
  });
});

describe('planLift', () => {
  it('lays from the shaft floor to flush with the ground, the cage\'s room over it, and building takes it from the kit', () => {
    const base = new Base();
    const p = planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open));
    expect(p).toEqual({ kind: 'lift', x: 0, z: 0, y0: -10, y1: 0, size: 1, wires: [], why: null });
    // A tunnel part way up, under rock, is not the top.
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft(tunnel(-7)).open)).y1).toBe(0);
    base.build(p, true);
    expect(base.lifts).toEqual([{ id: 1, x: 0, z: 0, y0: -10, y1: 0, cage: -10, fromKit: true, size: 1 }]);
    expect(base.kit.lift).toBe(STARTER_KIT.lift - 1);
    expect(liftTop(base.lifts[0])).toBe(Math.ceil(T.lift.cageHeight) - 1);
    expect(base.liftAt(0, -10, 0)).toBe(base.lifts[0]);
    expect(base.liftAt(0, 2, 0)).toBe(base.lifts[0]);
    // The power tower's cells over the top stop are the lift's too, up to towerTop.
    expect(towerTop(base.lifts[0])).toBe(Math.ceil(T.lift.tower.height) - 1);
    expect(base.liftAt(0, 4, 0)).toBe(base.lifts[0]);
    expect(base.liftAt(0, 5, 0)).toBeNull();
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

describe('the lift\'s power tower', () => {
  it('needs its tower\'s cells open over the top stop, and free of pieces', () => {
    // The sky check over a column reaches 3 cells over y1; the tower takes one more.
    expect(planLift(new Base(), { x: 0, y: -10, z: 0 }, lenv(shaft([], [key(0, 4, 0)]).open)).why).toBe('Blocked');
    expect(planLift(new Base(), { x: 0, y: -10, z: 0 }, lenv(shaft([], [key(0, 5, 0)]).open)).why).toBeNull();
    const lamp = new Base();
    lamp.addLamp({ kind: 'lamp', x: 0, y: 4, z: 0, fromKit: true, face: 2 });
    expect(planLift(lamp, { x: 0, y: -10, z: 0 }, lenv(shaft().open)).why).toBe('Blocked');
    // A lift lower down the same column: its cage's room ends at -11, its tower's cells reach up into this one's run.
    const deep = shaft([], [key(0, -11, 0)], 20).open, under = new Base();
    under.addLift({ x: 0, z: 0, y0: -20, y1: -13, fromKit: false });
    expect(liftTop({ y1: -13 })).toBe(-11);
    expect(planLift(under, { x: 0, y: -10, z: 0 }, lenv(deep)).why).toBe('Blocked');
    expect(planLift(new Base(), { x: 0, y: -10, z: 0 }, lenv(deep)).why).toBeNull();
  });

  it('is refused with a wire through its tower', () => {
    const wired = new Base();
    // Two bracket poles 4.5 m over the ground, either side of the shaft: the wire crosses the tower, over the cage's room.
    const a = wired.addPole({ x: -3, y: 4, z: 0, bracket: true, fromKit: true, face: 2 });
    const b = wired.addPole({ x: 3, y: 4, z: 0, bracket: true, fromKit: true, face: 2 });
    wired.addWire(a.id, b.id);
    expect(planLift(wired, { x: 0, y: -10, z: 0 }, lenv(shaft().open)).why).toBe(ON_WIRE);
  });

  it('wires itself from its socket to the nearest node of each network within reach, and building makes the wires', () => {
    const base = new Base();
    const near = base.addPole({ x: 3, y: 0, z: 3, bracket: false, fromKit: true });
    const other = base.addPole({ x: 5, y: 0, z: 1, bracket: false, fromKit: true });
    base.addWire(near.id, other.id);
    const lone = base.addPole({ x: 1, y: 0, z: 5, bracket: false, fromKit: true });
    base.addPole({ x: 40, y: 0, z: 0, bracket: false, fromKit: true });
    const p = planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open));
    expect(p.why).toBeNull();
    expect(liftSocket(p)).toEqual({ x: 1 - T.lift.post / 2, y: T.lift.tower.socket, z: 1 - T.lift.post / 2 });
    // From the socket (about 1, 4.5, 1): one wire to the two-pole network (its nearer pole, 4.4 m off, not the one 5.3
    // m off) and one to the lone pole (5.3 m); none to the pole 40 m away.
    expect(p.wires).toEqual([{ a: NEW_NODE, b: near.id }, { a: NEW_NODE, b: lone.id }]);
    base.build(p, true);
    const id = base.lifts[0].id;
    expect(base.wires.filter((w) => w.a === id || w.b === id).map((w) => w.b).sort()).toEqual([near.id, lone.id].sort());
    expect(wirePoint(base, id)).toEqual(liftSocket(base.lifts[0]));
    // No node in reach is no refusal: it is built, and says "No power" until a pole is put near it.
    const bare = planLift(new Base(), { x: 0, y: -10, z: 0 }, lenv(shaft().open));
    expect(bare).toMatchObject({ wires: [], why: null });
  });

  it('its own tower never blocks its wires: a pole on its far side wires to it, built before or after it', () => {
    // A floor pole 3 cells off on the -x/-z side: the wire from the +x/+z socket crosses the tower, over the cage.
    const env = { open: shaft().open, short: () => null };
    const first = new Base();
    const pole = first.addPole({ x: -3, y: 0, z: -3, bracket: false, fromKit: true });
    const p = planLift(first, { x: 0, y: -10, z: 0 }, lenv(shaft().open));
    expect(p.why).toBeNull();
    expect(p.wires).toEqual([{ a: NEW_NODE, b: pole.id }]);
    first.build(p, true);
    const after = new Base();
    after.build(planLift(after, { x: 0, y: -10, z: 0 }, lenv(shaft().open)), true);
    const later = planPole(after, { x: -3, y: 0, z: -3 }, env);
    expect(later.why).toBeNull();
    expect(later.wires).toEqual([{ a: NEW_NODE, b: after.lifts[0].id }]);
    // The socket's cell is the lift's own top tower cell, so rock at the diagonal cell outside does not matter.
    const s = liftSocket(after.lifts[0]);
    expect([Math.floor(s.x), Math.floor(s.y), Math.floor(s.z)]).toEqual([0, towerTop(after.lifts[0]), 0]);
    const rock = (x: number, y: number, z: number) => !(x === 1 && z === 1 && y === 4) && shaft().open(x, y, z);
    expect(planPole(after, { x: -3, y: 0, z: -3 }, { open: rock, short: () => null }).wires).toEqual([{ a: NEW_NODE, b: after.lifts[0].id }]);
    // A wire into the socket through the lift's cage room (from low down the shaft side) is still refused.
    expect(wireClear(after, { x: -3, y: -5.5, z: 0.5 }, s, { open: () => true, short: () => null })).toBe(false);
  });

  it('a pole built later within reach wires itself to the lift\'s socket', () => {
    const base = new Base();
    base.build(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open)), true);
    const id = base.lifts[0].id;
    const pole = planPole(base, { x: 4, y: 0, z: 4 }, { open: shaft().open, short: () => null });
    expect(pole.why).toBeNull();
    expect(pole.wires).toEqual([{ a: NEW_NODE, b: id }]);
    // Its wire into the socket keeps out of the cage's room (up through liftTop).
    base.build(pole, true);
    expect(wireHits(base, { x: 0.5, z: 0.5, yaw: 0, hx: 0.5, hz: 0.5, y0: -10, y1: liftTop(base.lifts[0]) + 1 })).toBe(false);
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
    // And the tower's, up to its top.
    expect(blockRefusal(base, { x: 0, y: 4, z: 0 })).toBe(LIFT_HERE);
    expect(blockRefusal(base, { x: 0, y: 5, z: 0 })).toBeNull();
    expect(planPole(base, { x: 0, y: 3, z: 0 }, penv).why).toBe(LIFT_HERE);
    expect(planLamp(base, 'lamp', { x: 0, y: 4, z: 0 }, penv).why).toBe(LIFT_HERE);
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
    // Nor through its tower's box.
    expect(wireClear(base, { x: -3, y: 4.5, z: 0.5 }, { x: 3, y: 4.5, z: 0.5 }, { open: () => true, short: () => null })).toBe(false);
    expect(wireClear(base, { x: -3, y: 5.5, z: 0.5 }, { x: 3, y: 5.5, z: 0.5 }, { open: () => true, short: () => null })).toBe(true);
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

  it('is picked by its tower too, but riding in it never takes in the tower over the cage', () => {
    const base = withLift(), l = base.lifts[0];
    // Looking at the tower over the top stop, from beside it, aims at the lift.
    expect(pickPiece(base, { x: 2.5, y: towerTop(l) + 0.5, z: 0.5 }, { x: -1, y: 0, z: 0 }, 5)).toEqual({ kind: 'lift', lift: l });
    expect(pickPiece(base, { x: 2.5, y: towerTop(l) + 1.5, z: 0.5 }, { x: -1, y: 0, z: 0 }, 5)).toBeNull();
    // From inside the tower nothing of it is aimed at, as from inside its run; but that is not being in the lift.
    expect(pickPiece(base, { x: 0.5, y: towerTop(l) + 0.5, z: 0.5 }, { x: 1, y: 0, z: 0 }, 5)).toBeNull();
    expect(insideLift(l, { x: 0.5, y: towerTop(l) + 0.5, z: 0.5 })).toBe(false);
    expect(insideLift(l, { x: 0.5, y: l.y1 + 1.6, z: 0.5 })).toBe(true);
    expect(takeBackRefusal(base, { kind: 'lift', lift: l }, { x: 0.5, y: towerTop(l) + 0.5, z: 0.5 })).toBeNull();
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
    expect(j.lifts).toEqual([{ id: 1, x: 0, z: 0, y0: -10, y1: 0, cage: -6, fromKit: true, size: 1 }]);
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

  it('saves and loads its wires; a save marks its lifts wired, so one unwired on purpose stays unwired', () => {
    const base = withLift();
    const pole = base.addPole({ x: 3, y: 0, z: 3, bracket: false, fromKit: true });
    const id = base.lifts[0].id;
    base.addWire(id, pole.id);
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.liftWires).toBe(true);
    const back = Base.fromJSON(j);
    expect(back.wires).toEqual([{ a: id, b: pole.id }]);
    expect(back.oldLifts).toEqual([]);
    // Unwired in a new save: loaded, nothing waits to wire it.
    j.wires = [];
    const bare = Base.fromJSON(j);
    expect(bare.oldLifts).toEqual([]);
    bare.wireOldLifts(penv);
    expect(bare.wires).toEqual([]);
    j.liftWires = 'yes';
    expect(() => Base.fromJSON(j)).toThrow('Base is corrupt');
  });

  it('loads a record holding pieces in what are now tower cells, before and after its lifts are wired and saved', () => {
    const base = withLift();
    const good = () => JSON.parse(JSON.stringify(base.toJSON()));
    // An old record: a bracket pole in the tower's top cell (0, 4, 0), and a pole 3 m off to wire to.
    const old = good();
    delete old.liftWires;
    old.nextId = 10;
    old.poles = [{ id: 5, x: 0, y: 4, z: 0, bracket: true, fromKit: true, face: 2 }, { id: 6, x: 3, y: 0, z: 3, bracket: false, fromKit: true, face: 0 }];
    const b = Base.fromJSON(old);
    expect(b.oldLifts).toEqual([1]);
    b.wireOldLifts(penv);
    expect(b.oldLifts).toEqual([]);
    const saved = JSON.parse(JSON.stringify(b.toJSON()));
    expect(saved.liftWires).toBe(true);
    const back = Base.fromJSON(saved);
    expect(back.poles).toHaveLength(2);
    expect(back.wires).toEqual(b.wires);
    // A second lift whose run starts in the first's tower (cells 3 and 4), clear of its cage's room (up to 2): loads,
    // with the marker or without, as before the towers.
    const two = good();
    two.nextId = 10;
    two.lifts.push({ ...two.lifts[0], id: 5, y0: 4, y1: 8, cage: 4 });
    expect(Base.fromJSON(two).lifts).toHaveLength(2);
    delete two.liftWires;
    expect(Base.fromJSON(two).lifts).toHaveLength(2);
  });

  it('an old lift waits until the world is loaded over its whole wire reach', () => {
    const base = withLift();
    const pole = base.addPole({ x: 3, y: 0, z: 3, bracket: false, fromKit: true });
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    delete j.liftWires;
    const old = Base.fromJSON(j);
    const s = liftSocket(old.lifts[0]);
    // Its own column loaded, but not a column 9 m off: it waits.
    old.wireOldLifts(penv, (x, z) => Math.hypot(x - s.x, z - s.z) < 9);
    expect(old.oldLifts).toEqual([1]);
    expect(old.wires).toEqual([]);
    // Every column within wireReach (the square's corners too) loaded: wired.
    old.wireOldLifts(penv, (x, z) => Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) <= T.power.wireReach + 1e-6);
    expect(old.oldLifts).toEqual([]);
    expect(old.wires).toEqual([{ a: 1, b: pole.id }]);
  });

  it('plans no wires when they would pass the wire limit, and is still built', () => {
    const base = new Base();
    const pole = base.addPole({ x: 3, y: 0, z: 3, bracket: false, fromKit: true });
    expect(planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open)).wires).toEqual([{ a: NEW_NODE, b: pole.id }]);
    // Fill the base up to maxWires with wires between far poles.
    let prev = base.addPole({ x: 100, y: 0, z: 0, bracket: false, fromKit: true }).id;
    for (let i = 1; base.wires.length < T.power.maxWires; i++) {
      const next = base.addPole({ x: 100 + i, y: 0, z: 0, bracket: false, fromKit: true }).id;
      base.addWire(prev, next);
      prev = next;
    }
    const p = planLift(base, { x: 0, y: -10, z: 0 }, lenv(shaft().open));
    expect(p).toMatchObject({ wires: [], why: null });
  });

  it('an old save\'s lifts are wired once from their sockets, when the world is loaded about them', () => {
    const base = withLift();
    const pole = base.addPole({ x: 3, y: 0, z: 3, bracket: false, fromKit: true });
    const id = base.lifts[0].id;
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    delete j.liftWires;
    const old = Base.fromJSON(j);
    expect(old.oldLifts).toEqual([id]);
    // Not loaded yet: it waits, and a save made meanwhile is still an old one.
    old.wireOldLifts(penv, () => false);
    expect(old.wires).toEqual([]);
    expect(old.toJSON().liftWires).toBe(false);
    expect(Base.fromJSON(JSON.parse(JSON.stringify(old.toJSON()))).oldLifts).toEqual([id]);
    // Loaded: wired as a lift built now would be, once.
    old.wireOldLifts(penv);
    expect(old.wires).toEqual([{ a: id, b: pole.id }]);
    expect(old.oldLifts).toEqual([]);
    expect(old.toJSON().liftWires).toBe(true);
    old.step(1, 0, () => 0);
    expect(old.liftNoPower(id)).toBe('No power');
    // An old save's lift that already has a wire is left as it is.
    const wired = JSON.parse(JSON.stringify(old.toJSON()));
    delete wired.liftWires;
    expect(Base.fromJSON(wired).oldLifts).toEqual([]);
  });
});

describe('the big lift (edit and big lift, 4)', () => {
  /** Ground under y = 0, a 2 by 2 shaft over x, z in 0..1 from y = -10 up, and whatever cells are listed dug or filled. */
  function bigShaft(dug: string[] = [], filled: string[] = []) {
    const d = new Set(dug), f = new Set(filled);
    const open = (x: number, y: number, z: number): boolean => {
      const k = key(x, y, z);
      if (f.has(k)) return false;
      if (d.has(k)) return true;
      if ((x === 0 || x === 1) && (z === 0 || z === 1) && y >= -10) return true;
      return y >= 0;
    };
    return { open, dug: d, filled: f };
  }
  const AWAY = { x: 1, z: 1 };
  const lay = (base: Base, open = bigShaft().open, cell = { x: 0, y: -10, z: 0 }, view = AWAY, o: Partial<LiftEnv> = {}) =>
    planLift(base, cell, lenv(open, o), 2, view);
  const withBig = () => {
    const base = new Base();
    base.build(lay(base), true);
    return base;
  };

  it('has 8 cells beside its footprint, and a stop off any one of them', () => {
    const run = { x: 0, z: 0, y0: -10, y1: 0, size: 2 };
    const sides = liftSides(run);
    expect(sides.map((c) => key(c.x, 0, c.z)).sort()).toEqual(
      [key(2, 0, 0), key(2, 0, 1), key(-1, 0, 0), key(-1, 0, 1), key(0, 0, 2), key(1, 0, 2), key(0, 0, -1), key(1, 0, -1)].sort());
    expect(liftSides({ x: 3, z: 4 })).toEqual([{ x: 4, z: 4, dx: 1, dz: 0 }, { x: 2, z: 4, dx: -1, dz: 0 }, { x: 3, z: 5, dx: 0, dz: 1 }, { x: 3, z: 3, dx: 0, dz: -1 }]);
    expect(liftStops(run, bigShaft().open)).toEqual([-10, 0]);
    for (const c of sides) {
      // A mouth 2 cells high off that one side cell, on closed ground.
      const w = bigShaft([key(c.x, -6, c.z), key(c.x, -5, c.z)]);
      expect(liftStops(run, w.open)).toEqual([-10, -6, 0]);
    }
  });

  it('lays in a clear 2 by 2 shaft from its floor to flush with the ground, from the big lift kit', () => {
    const base = new Base();
    const p = lay(base);
    expect(p).toEqual({ kind: 'lift', x: 0, z: 0, y0: -10, y1: 0, size: 2, wires: [], why: null });
    base.build(p, true);
    expect(base.lifts).toEqual([{ id: 1, x: 0, z: 0, y0: -10, y1: 0, cage: -10, fromKit: true, size: 2 }]);
    expect(base.kit.biglift).toBe(STARTER_KIT.biglift - 1);
    expect(base.kit.lift).toBe(STARTER_KIT.lift);
    expect(lay(new Base(), bigShaft().open, { x: 0, y: -10, z: 0 }, AWAY, { short: (k) => (k === 'biglift' ? 'None left in the kit' : null) }).why)
      .toBe('None left in the kit');
  });

  it('is refused with a bottom cell over no ground, a cell blocked, partial ground under one cell, or in a shaft 1 wide', () => {
    const base = new Base();
    expect(lay(base, bigShaft([key(1, -11, 1)]).open).why).toBe('Needs ground under it');
    expect(lay(base, bigShaft([], [key(1, -4, 0)]).open).why).toBe('Blocked');
    expect(lay(base, bigShaft([], [key(0, 1, 1)]).open).why).toBe('Blocked');
    expect(lay(base, bigShaft([], [key(1, -10, 1)]).open).why).toBe('Blocked');
    expect(lay(base, bigShaft().open, { x: 0, y: -10, z: 0 }, AWAY, { floorAt: (c) => (c.x === 1 && c.z === 1 && c.y === -10 ? 0.9 : null) }).why)
      .toBe(LIFT_UNEVEN);
    // Every floor cell full: one cell up.
    const raised = bigShaft([], [key(0, -10, 0), key(1, -10, 0), key(0, -10, 1), key(1, -10, 1)]);
    expect(lay(base, raised.open, { x: 0, y: -10, z: 0 }, AWAY, { floorAt: (c) => (c.y === -10 ? 0.9 : null) })).toMatchObject({ y0: -9, y1: 0, why: null });
    expect(lay(base, shaft().open).why).toBe('Blocked');
    // A small lift already in one column.
    base.addLift({ x: 1, z: 1, y0: -10, y1: 0, fromKit: false });
    expect(lay(base).why).toBe('Blocked');
  });

  it('takes the aimed cell as the corner nearest you, the rest away from you, in each view quadrant', () => {
    const quadrants: [{ x: number; y: number; z: number }, { x: number; z: number }][] = [
      [{ x: 0, y: -10, z: 0 }, { x: 1, z: 1 }], [{ x: 1, y: -10, z: 0 }, { x: -1, z: 1 }],
      [{ x: 0, y: -10, z: 1 }, { x: 1, z: -1 }], [{ x: 1, y: -10, z: 1 }, { x: -1, z: -1 }],
    ];
    for (const [cell, view] of quadrants) {
      expect(liftCorner(cell, 2, view)).toEqual({ x: 0, z: 0 });
      expect(lay(new Base(), bigShaft().open, cell, view)).toMatchObject({ x: 0, z: 0, size: 2, why: null });
    }
    // The small lift is always the aimed cell.
    expect(liftCorner({ x: 5, z: 6 }, 1, { x: -1, z: -1 })).toEqual({ x: 5, z: 6 });
  });

  it('takes all 4 columns of its run: blocks, belts, poles and wires are refused in each', () => {
    const base = withBig();
    const l = base.lifts[0];
    for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      expect(base.liftAt(x, -10, z)).toBe(l);
      expect(base.liftAt(x, 2, z)).toBe(l);
      expect(base.liftAt(x, 4, z)).toBe(l);
      expect(base.liftAt(x, 5, z)).toBeNull();
      expect(blockRefusal(base, { x, y: -4, z })).toBe(LIFT_HERE);
    }
    expect(base.liftAt(2, -5, 0)).toBeNull();
    expect(base.liftAt(0, -5, 2)).toBeNull();
    expect(base.liftAt(-1, -5, 0)).toBeNull();
    const shaftCells: CellAt = (x, y, z) => (bigShaft().open(x, y, z) ? EMPTY : BASALT);
    expect(planBelt(base, { x: 1, y: -10, z: 1 }, 0, { world: shaftCells, lander: { x: -60, y: 0, z: -60 }, bodies: [], short: () => null }).why).toBe(LIFT_HERE);
    expect(planPole(base, { x: 1, y: -10, z: 0 }, { open: bigShaft().open, short: () => null }).why).toBe(LIFT_HERE);
    expect(wireClear(base, { x: -3, y: -5.5, z: 1.5 }, { x: 3, y: -5.5, z: 1.5 }, { open: () => true, short: () => null })).toBe(false);
    expect(base.protects({ x: 1, y: -11, z: 1 })).toBe(true);
    // A machine over any part of its mouth.
    const flat: Solidity = (_x, y) => -y;
    expect(plan(base, 'generator', { x: 2.4, y: 0, z: 1.5 }, 0, { world: flat, lander: { x: -60, y: 0, z: -60 }, bodies: [], short: () => null }).why).toBe(LIFT_HERE);
  });

  it('is picked by its whole run, refused from inside any column, and goes back to the big lift kit', () => {
    const base = withBig();
    const hit = pickPiece(base, { x: 3.5, y: -5.5, z: 1.5 }, { x: -1, y: 0, z: 0 }, 5);
    expect(hit).toEqual({ kind: 'lift', lift: base.lifts[0] });
    expect(takeBackRefusal(base, hit!, { x: 1.5, y: -8.5, z: 1.5 })).toBe('You are in the lift');
    expect(takeBackRefusal(base, hit!, { x: 3.5, y: -5.5, z: 1.5 })).toBeNull();
    expect(base.takeBack(hit!)).toEqual({ kind: 'biglift', fromKit: true });
    expect(base.kit.biglift).toBe(STARTER_KIT.biglift);
  });

  it('saves its size; an old save\'s lift is size 1, and its kit counts big lifts placed', () => {
    const base = withBig();
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.lifts[0].size).toBe(2);
    expect(Base.fromJSON(j).lifts).toEqual(base.lifts);
    expect(Base.fromJSON(j).toJSON()).toEqual(base.toJSON());
    const old = JSON.parse(JSON.stringify(j));
    delete old.lifts[0].size;
    delete old.kit.biglift;
    const b = Base.fromJSON(old);
    expect(b.lifts[0].size).toBe(1);
    expect(b.kit.biglift).toBe(STARTER_KIT.biglift);
    const kitless = JSON.parse(JSON.stringify(j));
    delete kitless.kit.biglift;
    expect(Base.fromJSON(kitless).kit.biglift).toBe(STARTER_KIT.biglift - 1);
    for (const size of [3, 0, '2', null]) {
      const bad = JSON.parse(JSON.stringify(j));
      bad.lifts[0].size = size;
      expect(() => Base.fromJSON(bad)).toThrow('Base is corrupt');
    }
    // A small lift in one of its columns.
    const two = JSON.parse(JSON.stringify(j));
    two.nextId = 10;
    two.lifts.push({ id: 5, x: 1, z: 1, y0: -4, y1: -1, cage: -4, fromKit: false, size: 1 });
    expect(() => Base.fromJSON(two)).toThrow('Base is corrupt');
    two.lifts[1].x = 2;
    expect(Base.fromJSON(two).lifts).toHaveLength(2);
  });
});
