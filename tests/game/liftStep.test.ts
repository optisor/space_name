import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type Piece } from '../../src/game/base';
import { BaseShape } from '../../src/game/baseShape';
import { LiftCage, liftTop } from '../../src/game/lift';
import { MULE_IN_LIFT, inColumn, keepIn, liftNearest, muleBoards, muleRefusal, muleRides, muleSavedParked, ridesCage, stepLifts, stepOff, type LiftDrop, type LiftItem, type LiftMule, type LiftStepWorld, type LiftWait } from '../../src/game/liftStep';
import { Mule } from '../../src/game/mule';
import { MovingShapes, mulePush, muleNudges, withMoving } from '../../src/game/movingShapes';
import { Player, type MoveEnv, type MoveInput } from '../../src/game/player';

const R = T.onFoot.radius, DT = 1 / 60, HALF = T.blockDig.dropSize / 2;
const idle: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
/** yaw −π/2 faces +x. */
const east: MoveInput = { ...idle, forward: 1, yaw: -Math.PI / 2 };
const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };

/**
 * A lift at (0, 0) from y −10 to 0 in a shaft: ground under −10, and under 0 outside the shaft's column. `size` 2 makes
 * it a big lift in a 2 × 2 shaft; `mule` hands the step a mule.
 */
function rig(o: {
  powered?: boolean; drops?: LiftDrop[]; items?: LiftItem[]; at?: [number, number, number]; tunnel?: boolean; size?: 1 | 2; mule?: LiftMule;
  /** The lift's home stop (equipment screens: waits at the surface), or null; left out, the world has no `home`. */
  home?: number | null;
  /** Overrides which cells (by index) count as open for stepping the mule off. */
  cells?: (x: number, y: number, z: number) => boolean;
  /** The moving shapes, with the mule's set from it each frame as the session does (solid things); the walker steps against them. */
  moving?: MovingShapes;
} = {}) {
  const base = new Base(), n = o.size ?? 1;
  const lift = base.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true, size: n });
  const cage = new LiftCage(lift.cage);
  const shape = new BaseShape([], [{ id: lift.id, x: 0, z: 0, y0: -10, top: liftTop(lift), y: lift.cage, size: n }]);
  // With `tunnel`, a tunnel 2 m high runs off the shaft's bottom along +x.
  const open = (x: number, y: number, z: number) => (x >= 0 && x <= n && z >= 0 && z <= n) || (!!o.tunnel && x > n && y < -8 && z >= -0.5 && z <= n + 0.5);
  const world = (x: number, y: number, z: number) => (y < -10 || (y < 0 && !open(x, y, z)) ? 1 : -1);
  const still = shape.over(world), solid = o.moving ? withMoving(still, o.moving) : still;
  const [px, py, pz] = o.at ?? [0.5, -10, 0.5];
  const player = new Player(px, py, pz);
  let unstuck = 0, trapped = 0;
  const cells = o.cells ?? ((x: number, y: number, z: number) => world(x + 0.5, y + 0.5, z + 0.5) <= 0);
  const w: LiftStepWorld = {
    lifts: base.lifts, wants: base.liftWants, powered: () => o.powered ?? true, cage: () => cage,
    setCage: (id, y) => void shape.setCage(id, y), rider: player, drops: o.drops ?? null, items: o.items ?? null, mule: o.mule ?? null,
    unstick: () => void unstuck++, open: cells, muleTrapped: () => void trapped++,
  };
  if (o.home !== undefined) w.home = () => o.home ?? null;
  /** One frame as the session runs it: the lifts, then the walker. */
  const frame = (input: MoveInput = idle): LiftWait => {
    const waiting = stepLifts(DT, w);
    o.moving?.syncMule(o.mule ?? null);
    player.step(DT, input, env, solid);
    return waiting;
  };
  for (let i = 0; i < 20; i++) player.step(DT, idle, env, solid);
  return { base, lift, cage, player, frame, unstuck: () => unstuck, trapped: () => trapped };
}

/** A mule as the lift sees it: parks, is carried and steps off as Mule does. */
function fakeMule(x: number, y: number, z: number, following = true) {
  const m = {
    x, y, z, heading: 0.3, following, parkedOn: null as number | null, carried: 0,
    park(id: number, px: number, py: number, pz: number, h: number) {
      Object.assign(m, { parkedOn: id, x: px, y: py, z: pz, heading: h });
    },
    carry(dy: number) {
      m.y += dy;
      m.carried++;
    },
    unpark(px: number, py: number, pz: number, h: number) {
      Object.assign(m, { parkedOn: null, x: px, y: py, z: pz, heading: h });
    },
  };
  return m;
}
/** Runs the cage to its target. */
const ride = (r: ReturnType<typeof rig>, target: number) => {
  r.cage.target = target;
  for (let i = 0; i < 600 && r.cage.target !== null; i++) r.frame();
};

describe('the lift step', () => {
  it('wants power only while the cage has a target', () => {
    const r = rig();
    r.frame();
    expect(r.base.liftWants.get(r.lift.id)).toBe(false);
    r.cage.target = 0;
    r.frame();
    expect(r.base.liftWants.get(r.lift.id)).toBe(true);
    for (let i = 0; i < 400 && r.cage.target !== null; i++) r.frame();
    r.frame();
    expect(r.cage.y).toBe(0);
    expect(r.base.liftWants.get(r.lift.id)).toBe(false);
  });

  it('carries the rider on its floor up and down, the lift and the shape moving together', () => {
    const r = rig();
    expect(r.player.y).toBeCloseTo(-10, 2);
    r.cage.target = 0;
    for (let i = 0; i < 400 && r.cage.target !== null; i++) {
      r.frame();
      expect(Math.abs(r.player.y - r.lift.cage)).toBeLessThan(0.03);
    }
    expect(r.lift.cage).toBe(0);
    expect(r.player.y).toBeCloseTo(0, 2);
    r.cage.target = -10;
    for (let i = 0; i < 400 && r.cage.target !== null; i++) r.frame();
    expect(r.player.y).toBeCloseTo(-10, 2);
    expect(r.player.onGround).toBe(true);
  });

  it('pulls a rider leaning out at a stop in as the cage starts', () => {
    const r = rig({ at: [0.97, -10, 0.5], tunnel: true });
    expect(r.player.y).toBeCloseTo(-10, 2);
    r.player.vx = 1;
    r.cage.target = 0;
    r.frame();
    expect(r.player.x).toBeLessThanOrEqual(1 - R + 0.02);
    expect(Math.abs(r.player.y - r.lift.cage)).toBeLessThan(0.03);
    // keepIn alone: held a radius inside, outward speed stopped.
    const p = { x: 1.2, y: 0, z: 0.5, vx: 2, vz: 0.5, carry: () => {} };
    keepIn(p, r.lift);
    expect(p).toMatchObject({ x: 1 - R, vx: 0, vz: 0.5 });
  });

  it('keeps the rider in while it moves, and lets them walk out once it stops', () => {
    const r = rig();
    r.cage.target = 0;
    for (let i = 0; i < 400 && r.cage.target !== null; i++) {
      r.frame(east);
      expect(r.player.x).toBeLessThan(1);
      expect(Math.abs(r.player.y - r.lift.cage)).toBeLessThan(0.05);
    }
    expect(r.player.y).toBeCloseTo(0, 2);
    for (let i = 0; i < 120; i++) r.frame(east);
    expect(r.player.x).toBeGreaterThan(1.5);
    expect(r.player.y).toBeCloseTo(0, 2);
  });

  it('holds no one in a cage that has lost its power, target or not', () => {
    const r = rig({ powered: false, at: [0.97, -10, 0.5], tunnel: true });
    r.player.vx = 1;
    r.cage.target = 0;
    r.frame();
    // Unpowered: not pulled in, and free to walk out into the tunnel.
    expect(r.player.x).toBeGreaterThan(1 - R + 0.02);
    for (let i = 0; i < 120; i++) r.frame(east);
    expect(r.player.x).toBeGreaterThan(1.5);
    expect(r.cage.y).toBe(-10);
  });

  it('carries drops and ground items lying on its floor, never ones under it', () => {
    const onFloor: LiftDrop = { x: 0.5, y: -10 + HALF, z: 0.5, flight: -1 };
    const item: LiftItem = { x: 0.3, y: -10, z: 0.6 };
    const held: LiftDrop = { x: 0.5, y: -10 + HALF, z: 0.4, flight: -1, held: true };
    const r = rig({ drops: [onFloor, held], items: [item], at: [20, 0, 20] });
    r.cage.target = -5;
    for (let i = 0; i < 400 && r.cage.target !== null; i++) r.frame();
    expect(onFloor.y).toBeCloseTo(-5 + HALF, 6);
    expect(item.y).toBeCloseTo(-5, 6);
    expect(held.y).toBeCloseTo(-10 + HALF, 6);
    // Things on the shaft's bottom under the cage stay put as it comes down onto them, and as it rises away.
    const under: LiftDrop = { x: 0.5, y: -10 + HALF, z: 0.5, flight: -1 };
    const underItem: LiftItem = { x: 0.5, y: -10, z: 0.5 };
    const r2 = rig({ drops: [under], items: [underItem], at: [20, 0, 20] });
    r2.cage.y = r2.lift.cage = -6;
    r2.cage.target = -10 + T.blockDig.dropSize + 0.05;
    for (let i = 0; i < 400 && r2.cage.target !== null; i++) r2.frame();
    expect(under.y).toBeCloseTo(-10 + HALF, 6);
    expect(underItem.y).toBeCloseTo(-10, 6);
    r2.cage.target = -2;
    for (let i = 0; i < 400 && r2.cage.target !== null; i++) r2.frame();
    expect(under.y).toBeCloseTo(-10 + HALF, 6);
  });

  it('waits coming down onto someone in the shaft under it', () => {
    const r = rig();
    r.cage.y = r.lift.cage = -7.5;
    r.cage.target = -10;
    let waited = false;
    for (let i = 0; i < 200; i++) waited = !!r.frame() || waited;
    expect(waited).toBe(true);
    expect(r.cage.y).toBeGreaterThan(-10 + T.onFoot.height);
    expect(r.player.y).toBeCloseTo(-10, 2);
  });

  it("takes a big lift's column, and keeps its rider in, over its whole 2 × 2", () => {
    const r = rig({ size: 2, at: [1.6, -10, 1.6] });
    expect(inColumn(r.lift, 1.7, 1.7)).toBe(true);
    expect(inColumn(r.lift, 0.2, 1.9)).toBe(true);
    expect(inColumn(r.lift, 2.1, 1)).toBe(false);
    const p = { x: 2.2, y: 0, z: -0.3, vx: 2, vz: -1, carry: () => {} };
    keepIn(p, r.lift);
    expect(p).toMatchObject({ x: 2 - R, z: R, vx: 0, vz: 0 });
    // A rider on the far cell rides it up, held in while it moves.
    r.cage.target = 0;
    for (let i = 0; i < 400 && r.cage.target !== null; i++) {
      r.frame(east);
      expect(r.player.x).toBeLessThan(2);
      expect(Math.abs(r.player.y - r.lift.cage)).toBeLessThan(0.05);
    }
    expect(r.player.y).toBeCloseTo(0, 2);
  });

  it("carries drops and ground items on any of a big lift's four cells", () => {
    const drops: LiftDrop[] = [[0.5, 0.5], [1.5, 0.5], [0.5, 1.5], [1.5, 1.5]].map(([x, z]) => ({ x, y: -10 + HALF, z, flight: -1 }));
    const items: LiftItem[] = [{ x: 1.8, y: -10, z: 0.2 }, { x: 0.2, y: -10, z: 1.8 }];
    const r = rig({ size: 2, drops, items, at: [20, 0, 20] });
    r.cage.target = -5;
    for (let i = 0; i < 400 && r.cage.target !== null; i++) r.frame();
    for (const d of drops) expect(d.y).toBeCloseTo(-5 + HALF, 6);
    for (const g of items) expect(g.y).toBeCloseTo(-5, 6);
  });

  it('boards the following mule near a big cage starting off with you, parks it in the middle and steps it off by you', () => {
    // You on the cage's −z half; the mule following in the tunnel off the bottom stop.
    const m = fakeMule(4, -10, 1), r = rig({ size: 2, tunnel: true, mule: m, at: [1, -10, 0.4] });
    expect(muleBoards(m, r.lift, true)).toBe(true);
    r.cage.target = 0;
    r.frame();
    expect(m.parkedOn).toBe(r.lift.id);
    expect(m.x).toBe(1);
    expect(m.z).toBe(1);
    // Facing the top stop's first opening: the +x side.
    expect(m.heading).toBeCloseTo(-Math.PI / 2, 9);
    for (let i = 0; i < 600 && r.cage.target !== null; i++) {
      if (m.parkedOn !== null) expect(m.y).toBeCloseTo(r.lift.cage, 9);
      r.frame();
    }
    // At the top, off on the side nearest you (−z), half its length and muleOff out, facing out, on the floor.
    expect(m.parkedOn).toBeNull();
    expect(m).toMatchObject({ x: 0.5, y: 0 });
    expect(m.heading).toBeCloseTo(0, 9);
    expect(m.z).toBeCloseTo(-(T.gear.muleLength / 2 + T.lift.muleOff), 9);
    expect(r.trapped()).toBe(0);
  });

  it('carries a rider beside the parked mule up and down a big lift, never moved by it (solid things, final review)', () => {
    // You on the cage's −z half, 0.6 m from its middle: the parked mule's 1.4 × 2 m body would hold you.
    const m = fakeMule(4, -10, 1), moving = new MovingShapes(), r = rig({ size: 2, tunnel: true, mule: m, at: [1, -10, 0.4], moving });
    const push = { x: 0, z: 0 };
    let was = false, nudged = 0, parkedFrames = 0;
    /** As the session: after the lifts, the mule's nudge (afterMule) only when it is not parked nor just stepped off. */
    const run = (target: number) => {
      r.cage.target = target;
      for (let i = 0; i < 900 && r.cage.target !== null; i++) {
        r.frame();
        const parked = m.parkedOn !== null;
        if (parked) {
          parkedFrames++;
          expect(moving.mule.on).toBe(false);
          // Its body where it is parked would hold you: no push takes you out of it.
          expect(mulePush(m.x, m.y, m.z, m.heading, r.player.x, r.player.y, r.player.z, DT, push)).toBe('stuck');
          if (r.cage.target !== null) expect(ridesCage(r.player, r.lift)).toBe(true);
        }
        if (muleNudges(parked, was) && moving.mulePushNow(r.player.x, r.player.y, r.player.z, DT, push) !== 'clear') nudged++;
        was = parked;
      }
    };
    run(0);
    expect(r.player.y).toBeCloseTo(0, 1);
    // Back down with it: it boards again from the top stop, where it stepped off by you.
    expect(m.parkedOn).toBeNull();
    m.x = 1;
    m.z = 1;
    run(-10);
    expect(r.player.y).toBeCloseTo(-10, 1);
    expect(parkedFrames).toBeGreaterThan(200);
    expect(nudged).toBe(0);
    expect(r.unstuck()).toBe(0);
  });

  it('boards no mule that stays, is far, is already parked, or meets a small lift; one on the floor always boards', () => {
    const stay = fakeMule(4, -10, 1, false), r = rig({ size: 2, tunnel: true, mule: stay, at: [1, -10, 1] });
    ride(r, -5);
    expect(stay).toMatchObject({ parkedOn: null, x: 4, y: -10, carried: 0 });
    const far = fakeMule(1 + T.gear.muleFollow + T.lift.muleBoard + 0.1, -10, 1), r2 = rig({ size: 2, tunnel: true, mule: far, at: [1, -10, 1] });
    ride(r2, -5);
    expect(far).toMatchObject({ parkedOn: null, y: -10, carried: 0 });
    // Too far below the floor.
    expect(muleBoards(fakeMule(3, -10 - T.lift.muleBoardRise - 0.1, 1), r2.lift, true)).toBe(false);
    // Not with you on it (a near mule boards only with you).
    expect(muleBoards(fakeMule(4, -5, 1), r2.lift, false)).toBe(false);
    const small = fakeMule(2, -10, 0.5), r3 = rig({ tunnel: true, mule: small, at: [0.5, -10, 0.5] });
    expect(muleBoards(small, r3.lift, true)).toBe(false);
    ride(r3, -5);
    expect(small).toMatchObject({ parkedOn: null, y: -10, carried: 0 });
    // A staying mule on the big floor, you elsewhere: it boards, or the cage would leave it in the air.
    const on = fakeMule(0.8, -10, 1.3, false), r4 = rig({ size: 2, tunnel: true, mule: on, at: [20, 0, 20] });
    expect(muleRides(on, r4.lift)).toBe(true);
    r4.cage.target = -5;
    r4.frame();
    expect(on.parkedOn).toBe(r4.lift.id);
    expect(muleBoards(on, r4.lift, true)).toBe(false);
  });

  it('boards the mule only as the cage leaves its stop, never one met on the way or one that comes near after (final review)', () => {
    // You ride the big cage from the bottom to the top; a following mule waits by the shaft at −5, on the way.
    const mid = fakeMule(3, -5, 1), r = rig({ size: 2, tunnel: true, mule: mid, at: [1, -10, 1] });
    expect(muleBoards(mid, { ...r.lift, cage: -5 }, true)).toBe(true);
    ride(r, 0);
    expect(r.cage.y).toBe(0);
    expect(mid).toMatchObject({ parkedOn: null, x: 3, y: -5, carried: 0 });
    // A mule that walks up beside the cage after it has left: not taken.
    const late = fakeMule(20, -10, 20), r2 = rig({ size: 2, tunnel: true, mule: late, at: [1, -10, 1] });
    r2.cage.target = 0;
    r2.frame();
    r2.frame();
    Object.assign(late, { x: 3, y: r2.lift.cage, z: 1 });
    expect(muleBoards(late, r2.lift, true)).toBe(true);
    for (let i = 0; i < 600 && r2.cage.target !== null; i++) r2.frame();
    expect(late).toMatchObject({ parkedOn: null, x: 3, z: 1, carried: 0 });
  });

  it('refuses M and X on the lift the mule is parked in, and nothing else (final review)', () => {
    const r = rig({ size: 2 }), m = fakeMule(1, -10, 1), lift: Piece = { kind: 'lift', lift: r.lift };
    expect(muleRefusal(lift, m)).toBeNull();
    expect(muleRefusal(lift, null)).toBeNull();
    m.parkedOn = r.lift.id;
    expect(muleRefusal(lift, m)).toBe(MULE_IN_LIFT);
    expect(MULE_IN_LIFT).toBe('The mule is in the lift');
    m.parkedOn = r.lift.id + 1;
    expect(muleRefusal(lift, m)).toBeNull();
    m.parkedOn = r.lift.id;
    const pole = r.base.addPole({ x: 5, y: 0, z: 5, bracket: false, fromKit: true });
    expect(muleRefusal({ kind: 'pole', pole }, m)).toBeNull();
  });

  it('finds a mule saved parked: loose in a big column from a metre under it to a metre over its top (final review)', () => {
    const r = rig({ size: 2 }), top = liftTop(r.lift);
    expect(muleSavedParked(r.lift, fakeMule(1, -6, 1))).toBe(true);
    expect(muleSavedParked(r.lift, fakeMule(0.2, -11, 1.9))).toBe(true);
    expect(muleSavedParked(r.lift, fakeMule(1, top + 1, 1))).toBe(true);
    expect(muleSavedParked(r.lift, fakeMule(1, -11.1, 1))).toBe(false);
    expect(muleSavedParked(r.lift, fakeMule(1, top + 1.1, 1))).toBe(false);
    expect(muleSavedParked(r.lift, fakeMule(3, -6, 1))).toBe(false);
    const parked = fakeMule(1, -6, 1);
    parked.parkedOn = r.lift.id;
    expect(muleSavedParked(r.lift, parked)).toBe(false);
    expect(muleSavedParked(rig().lift, fakeMule(0.5, -6, 0.5))).toBe(false);
    // As the session recovers it: parked in the middle at the stop, then stepped off where the stop opens.
    const m = fakeMule(1, -6, 1), t = rig({ size: 2, tunnel: true, mule: m });
    m.park(t.lift.id, t.lift.x + 1, -10, t.lift.z + 1, m.heading);
    const cells = (x: number, y: number, z: number) => (x >= 0 && x < 2 && z >= 0 && z < 2) || (x >= 2 && y >= -10 && y < -8 && z >= 0 && z < 2) || y >= 0;
    expect(stepOff(m, t.lift, -10, cells, null)).toBe(true);
    expect(m.parkedOn).toBeNull();
    expect(m.y).toBe(-10);
    expect(m.x).toBeGreaterThan(2);
  });

  it('steps the mule off only where the cell out from the side is open with a floor, else the next side', () => {
    const r = rig({ size: 2, at: [20, 0, 20] });
    // At the top stop every side opens; the +x side's step-off cell (3, 0, 0) has no floor, so the next one is used.
    const cells = (x: number, y: number, z: number) => (x === 3 && y === -1) || y >= 0 || (x >= 0 && x < 2 && z >= 0 && z < 2);
    const m = fakeMule(1, 0, 1);
    m.parkedOn = r.lift.id;
    r.lift.cage = 0;
    expect(stepOff(m, r.lift, 0, cells, null)).toBe(true);
    expect(m.parkedOn).toBeNull();
    expect(m.x).toBeCloseTo(-(T.gear.muleLength / 2 + T.lift.muleOff), 9);
    expect(m.heading).toBeCloseTo(Math.PI / 2, 9);
  });

  it("keeps the mule parked and says so once when a stop has no way out, and carries it on the next ride", () => {
    const m = fakeMule(1, -10, 1), r = rig({ size: 2, mule: m, at: [1, -10, 1], cells: () => false });
    ride(r, -5);
    expect(m.parkedOn).toBe(r.lift.id);
    expect(m.y).toBeCloseTo(-5, 9);
    expect(r.trapped()).toBe(1);
    for (let i = 0; i < 30; i++) r.frame();
    expect(r.trapped()).toBe(1);
    ride(r, -8);
    expect(m.y).toBeCloseTo(-8, 9);
    expect(r.trapped()).toBe(2);
  });

  it('waits coming down onto the mule in a big shaft under it, not for one parked in it', () => {
    const m = fakeMule(1, -10, 1), r = rig({ size: 2, mule: m, at: [20, 0, 20] });
    r.cage.y = r.lift.cage = -6;
    r.cage.target = -10;
    let wait: LiftWait = false;
    for (let i = 0; i < 300; i++) wait = r.frame() || wait;
    expect(wait).toBe('mule');
    expect(r.cage.y).toBeGreaterThan(-10 + T.gear.muleBody[1]);
    m.parkedOn = 99;
    m.y = -20;
    expect(r.frame()).toBe(false);
  });

  it('holds a parked mule still and never stuck, carried with the cage, and sets it down not stuck with its tracks halted', () => {
    const base = new Base();
    const lift = base.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true, size: 2 });
    // Walls round the 2 × 2 shaft, as tight as a real one: a mule left to itself there is stuck or buried.
    const solid = (x: number, y: number, z: number) => (y < -10 || (y < 0 && !(x >= 0 && x <= 2 && z >= 0 && z <= 2)) ? 1 : -1);
    const ground = { height: () => -10 };
    const m = new Mule(1, -10, 1), target = { x: 30, y: 0, z: 30 };
    m.park(lift.id, 1, -10, 1, Math.PI / 2);
    for (let i = 0; i < 60 * (T.gear.muleStuck + 2); i++) {
      if (i % 4 === 0) m.carry(0.01);
      m.step(DT, target, solid, ground);
    }
    expect(m.stuck).toBe(false);
    expect(m.parked).toBe(true);
    expect(m.x).toBe(1);
    expect(m.y).toBeCloseTo(-10 + 0.01 * Math.ceil(60 * (T.gear.muleStuck + 2) / 4), 6);
    // Set down on a plain at 0: following again, not stuck, its tracks standing.
    m.unpark(4, 0, 1, -Math.PI / 2);
    expect(m.parked).toBe(false);
    expect(m.stuck).toBe(false);
    expect(m.tracks.speed).toBe(0);
    const plain = (_x: number, y: number) => (y < 0 ? 1 : -1);
    for (let i = 0; i < 120; i++) m.step(DT, target, plain, { height: () => 0 });
    expect(m.stuck).toBe(false);
    expect(m.y).toBeCloseTo(0, 2);
    expect(Math.hypot(m.x - 4, m.z - 1)).toBeGreaterThan(0.1);
  });

  it('works E on a lift only when nothing looked at is nearer and it is in reach', () => {
    expect(liftNearest(1.5, Infinity, Infinity, Infinity)).toBe(true);
    expect(liftNearest(1.5, 1.0, Infinity, Infinity)).toBe(false); // rock in front of the shaft
    expect(liftNearest(1.5, 3, 1.2, Infinity)).toBe(false);        // the port nearer
    expect(liftNearest(T.lift.callReach + 0.1)).toBe(false);
    expect(liftNearest(Infinity)).toBe(false);
  });
});

describe('a lift that waits at the surface (equipment screens)', () => {
  const OUT: [number, number, number] = [5, 0, 5];
  const frames = (r: ReturnType<typeof rig>, seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) r.frame();
  };

  it(`sends an idle, empty, powered cage to the top stop after ${T.lift.homeAfter} s`, () => {
    const r = rig({ at: OUT, home: 0 });
    frames(r, 19.9);
    expect([r.cage.target, r.base.liftWants.get(r.lift.id)]).toEqual([null, false]);
    frames(r, 0.1);
    expect([r.cage.target, r.base.liftWants.get(r.lift.id)]).toEqual([0, true]);
    frames(r, 10);
    expect([r.cage.y, r.cage.target]).toEqual([0, null]);
  });

  it('never goes with the walker in the cage, unpowered, with no home, or already there', () => {
    for (const o of [{ home: 0 }, { at: OUT, home: 0, powered: false }, { at: OUT, home: null }, { at: OUT }]) {
      const r = rig(o);
      frames(r, 40);
      expect([r.cage.target, r.cage.y]).toEqual([null, -10]);
    }
    const r = rig({ at: OUT, home: -10 });
    frames(r, 40);
    expect([r.cage.target, r.cage.y]).toEqual([null, -10]);
  });

  it('never goes with the mule on a big cage, parked or standing', () => {
    for (const parked of [true, false]) {
      const m = fakeMule(1, -10, 1, false);
      const r = rig({ at: OUT, home: 0, size: 2, mule: m });
      if (parked) m.parkedOn = r.lift.id;
      frames(r, 40);
      expect(r.cage.target).toBeNull();
    }
  });

  it('counts the 20 s from when the walker left the cage, not from when it stopped', () => {
    const r = rig({ home: 0 });
    frames(r, 25);
    expect(r.cage.target).toBeNull();
    r.player.x = OUT[0]; r.player.y = OUT[1]; r.player.z = OUT[2];
    frames(r, 1);
    expect(r.cage.target).toBeNull();
    frames(r, 18.9);
    expect(r.cage.target).toBeNull();
    frames(r, 0.2);
    expect(r.cage.target).toBe(0);
  });

  it('counts the 20 s from when power came back, not from when it stopped', () => {
    const o = { at: OUT, home: 0, powered: false };
    const r = rig(o);
    frames(r, 30);
    expect(r.cage.target).toBeNull();
    o.powered = true;
    frames(r, 1);
    expect(r.cage.target).toBeNull();
    frames(r, 18.9);
    expect(r.cage.target).toBeNull();
    frames(r, 0.2);
    expect(r.cage.target).toBe(0);
  });

  it('waits a further 20 s after a trip', () => {
    const r = rig({ at: OUT, home: 0 });
    frames(r, 15);
    r.cage.target = -5;
    frames(r, 5);
    expect([r.cage.y, r.cage.target]).toEqual([-5, null]);
    r.cage.target = -10;
    frames(r, 3);
    expect([r.cage.y, r.cage.target]).toEqual([-10, null]);
    frames(r, 17);
    expect(r.cage.target).toBeNull();
    frames(r, 3);
    expect(r.cage.target).toBe(0);
  });
});
