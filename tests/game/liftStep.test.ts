import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base } from '../../src/game/base';
import { BaseShape } from '../../src/game/baseShape';
import { LiftCage, liftTop } from '../../src/game/lift';
import { keepIn, liftNearest, stepLifts, type LiftDrop, type LiftItem, type LiftStepWorld } from '../../src/game/liftStep';
import { Player, type MoveEnv, type MoveInput } from '../../src/game/player';

const R = T.onFoot.radius, DT = 1 / 60, HALF = T.blockDig.dropSize / 2;
const idle: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
/** yaw −π/2 faces +x. */
const east: MoveInput = { ...idle, forward: 1, yaw: -Math.PI / 2 };
const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };

/** A lift at (0, 0) from y −10 to 0 in a shaft: ground under −10, and under 0 outside the shaft's column. */
function rig(o: { powered?: boolean; drops?: LiftDrop[]; items?: LiftItem[]; at?: [number, number, number]; tunnel?: boolean } = {}) {
  const base = new Base();
  const lift = base.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true });
  const cage = new LiftCage(lift.cage);
  const shape = new BaseShape([], [{ id: lift.id, x: 0, z: 0, y0: -10, top: liftTop(lift), y: lift.cage }]);
  // With `tunnel`, a tunnel 2 m high runs off the shaft's bottom along +x.
  const open = (x: number, y: number, z: number) => (x >= 0 && x <= 1 && z >= 0 && z <= 1) || (!!o.tunnel && x > 1 && y < -8 && z >= -0.5 && z <= 1.5);
  const world = (x: number, y: number, z: number) => (y < -10 || (y < 0 && !open(x, y, z)) ? 1 : -1);
  const solid = shape.over(world);
  const [px, py, pz] = o.at ?? [0.5, -10, 0.5];
  const player = new Player(px, py, pz);
  let unstuck = 0;
  const w: LiftStepWorld = {
    lifts: base.lifts, wants: base.liftWants, powered: () => o.powered ?? true, cage: () => cage,
    setCage: (id, y) => void shape.setCage(id, y), rider: player, drops: o.drops ?? null, items: o.items ?? null,
    unstick: () => void unstuck++,
  };
  /** One frame as the session runs it: the lifts, then the walker. */
  const frame = (input: MoveInput = idle): boolean => {
    const waiting = stepLifts(DT, w);
    player.step(DT, input, env, solid);
    return waiting;
  };
  for (let i = 0; i < 20; i++) player.step(DT, idle, env, solid);
  return { base, lift, cage, player, frame, unstuck: () => unstuck };
}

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
    for (let i = 0; i < 200; i++) waited = r.frame() || waited;
    expect(waited).toBe(true);
    expect(r.cage.y).toBeGreaterThan(-10 + T.onFoot.height);
    expect(r.player.y).toBeCloseTo(-10, 2);
  });

  it('works E on a lift only when nothing looked at is nearer and it is in reach', () => {
    expect(liftNearest(1.5, Infinity, Infinity, Infinity)).toBe(true);
    expect(liftNearest(1.5, 1.0, Infinity, Infinity)).toBe(false); // rock in front of the shaft
    expect(liftNearest(1.5, 3, 1.2, Infinity)).toBe(false);        // the port nearer
    expect(liftNearest(T.lift.callReach + 0.1)).toBe(false);
    expect(liftNearest(Infinity)).toBe(false);
  });
});
