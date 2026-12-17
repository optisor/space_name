import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BaseShape, NO_SHAPE, extent, solidIn, type ShapeModule } from '../../src/game/baseShape';
import { Player, type MoveEnv, type MoveInput, type Solidity } from '../../src/game/player';

const FLAT: Solidity = (_x, y) => -y;
const at = (kind: ShapeModule['kind'], x: number, y: number, z: number, yaw = 0): ShapeModule => ({ kind, x, y, z, yaw });
const walk = (pl: Player, s: Solidity, yaw: number, seconds: number): void => {
  const input: MoveInput = { forward: 1, strafe: 0, run: false, jump: false, yaw };
  const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
  for (let i = 0; i < seconds * 60; i++) pl.step(1 / 60, input, env, s);
};

describe('shapes in their own frame', () => {
  it('makes machines solid and leaves room under the solar panel', () => {
    expect(solidIn('generator', 0, 1, 0)).toBe(true);
    expect(solidIn('generator', 0, -0.1, 0)).toBe(false); // on legs: open under it
    expect(solidIn('extractor', 1.2, 2.4, 1.2)).toBe(true);
    expect(solidIn('solar', 0, 1, 0)).toBe(true);         // the mast
    expect(solidIn('solar', 1, 1, 0)).toBe(false);        // under the panel
    expect(solidIn('solar', 1, 2.5, 0)).toBe(true);       // the panel
  });

  it('makes a hatch and the builder solid boxes', () => {
    expect(extent('hatch')).toEqual({ hx: 0.5, hz: 0.5, height: 2 });
    expect(solidIn('hatch', 0, 1.9, 0.4)).toBe(true);
    expect(solidIn('hatch', 0, 2.1, 0)).toBe(false);
    expect(solidIn('hatch', 0.6, 1, 0)).toBe(false);
    expect(extent('builder')).toEqual({ hx: 1, hz: 0.7, height: 1.6 });
    expect(solidIn('builder', 0.9, 1.5, -0.6)).toBe(true);
    expect(solidIn('builder', 0, 1.7, 0)).toBe(false);
  });

  it("makes a machine arm's post a thin box from its foot up to the shoulder", () => {
    expect(extent('post')).toEqual({ hx: 0.15, hz: 0.15, height: 1.2 });
    expect(solidIn('post', 0.1, 1.1, -0.1)).toBe(true);
    expect(solidIn('post', 0.2, 0.5, 0)).toBe(false);
    expect(solidIn('post', 0, 1.3, 0)).toBe(false);
  });
});

describe('the base shape in the world', () => {
  it('places and turns pieces', () => {
    // The builder turned a quarter: 1.4 m along x, 2 m along z.
    const s = new BaseShape([at('builder', 10, 0, 20, Math.PI / 2)]);
    expect(s.solid(10.6, 1, 20)).toBe(true);
    expect(s.solid(10.8, 1, 20)).toBe(false);
    expect(s.solid(10, 1, 20.9)).toBe(true);
    expect(s.count).toBe(1);
  });

  it('tells the ground a piece stands over, at any height, with a margin', () => {
    // The builder turned a quarter: 1.4 m along x, 2 m along z; the solar array's panel 2 m each way along x.
    const s = new BaseShape([at('builder', 10, 0, 20, Math.PI / 2), at('solar', 30, 0, 20)]);
    expect(s.covers(10.6, 20, 0)).toBe(true);
    expect(s.covers(10.8, 20, 0)).toBe(false);
    expect(s.covers(10.8, 20, 0.3)).toBe(true);
    expect(s.covers(11.1, 20, 0.3)).toBe(false);
    // Under the solar panel is covered though one can walk there.
    expect(s.solid(31.2, 1, 20)).toBe(false);
    expect(s.covers(31.2, 20, 0)).toBe(true);
    expect(NO_SHAPE.covers(10, 20, 1)).toBe(false);
  });

  it('adds itself over the world', () => {
    const s = new BaseShape([at('generator', 0, 0.2, 0)]);
    const world: Solidity = () => -1;
    expect(s.over(world)(0, 1, 0)).toBe(1);
    expect(s.over(world)(5, 1, 0)).toBe(-1);
    expect(Number.isNaN(s.over(() => NaN)(5, 1, 0))).toBe(true);
    expect(NO_SHAPE.solid(0, 0, 0)).toBe(false);
  });

  it('stops a walker at a hatch', () => {
    const solid = new BaseShape([at('hatch', 0.5, 0, 3.5)]).over(FLAT);
    const pl = new Player(0.5, 0, 1);
    walk(pl, solid, Math.PI, 2); // toward +z
    expect(pl.z).toBeGreaterThan(2);
    expect(pl.z).toBeLessThan(3);
  });
});

describe('belt slabs', () => {
  it('stop the walker but not a drop, whose solidity ignores belt shapes', () => {
    const s = new BaseShape([at('belt', 10.5, 0, 10.5), at('generator', 20, 0, 20)]);
    expect(s.solid(10.5, 0.1, 10.5)).toBe(true);
    expect(s.solid(10.5, 0.1, 10.5, 'belt')).toBe(false);
    expect(s.solid(20, 0.5, 20, 'belt')).toBe(true);
    const walker = s.over(FLAT), drop: Solidity = (x, y, z) => (s.solid(x, y, z, 'belt') ? 1 : FLAT(x, y, z));
    expect(walker(10.5, 0.1, 10.5)).toBe(1);
    expect(drop(10.5, 0.1, 10.5)).toBe(-0.1);
  });
});

describe('lift cages', () => {
  const cage = (y: number) => ({ id: 7, x: 4, z: -2, y0: -10, top: 2, y });

  it('makes the cage floor and its four corner posts solid at its height', () => {
    const s = new BaseShape([], [cage(-10)]);
    expect(s.solid(4.5, -10.02, -1.5)).toBe(true);           // the floor, just under its top
    expect(s.solid(4.5, -9.5, -1.5)).toBe(false);            // room inside
    expect(s.solid(4.02, -9, -1.98)).toBe(true);             // a corner post
    expect(s.solid(4.5, -9, -1.98)).toBe(false);             // the open side between posts
    expect(s.solid(5.5, -10.02, -1.5)).toBe(false);          // outside the cell
    expect(s.solid(4.02, -10 + T.lift.cageHeight + 0.1, -1.98)).toBe(false); // over the posts
  });

  it("makes a big lift's cage solid over its whole 2 × 2 floor, with posts at its outer corners only", () => {
    const s = new BaseShape([], [{ ...cage(-10), size: 2 }]);
    // The floor under every one of the four cells, just under its top.
    for (const [x, z] of [[4.5, -1.5], [5.5, -1.5], [4.5, -0.5], [5.5, -0.5]]) expect(s.solid(x, -10.02, z)).toBe(true);
    expect(s.solid(6.5, -10.02, -1.5)).toBe(false);          // outside the 2 × 2
    expect(s.solid(5.5, -9.5, -0.5)).toBe(false);            // room inside
    // The four outer corner posts; none in the middle or at the inner cell corners.
    for (const [x, z] of [[4.02, -1.98], [5.98, -1.98], [4.02, -0.02], [5.98, -0.02]]) expect(s.solid(x, -9, z)).toBe(true);
    expect(s.solid(5, -9, -1)).toBe(false);
    expect(s.solid(4.98, -9, -1.98)).toBe(false);
    // Moved with setCage, all of it.
    s.setCage(7, -4);
    expect(s.solid(5.5, -4.02, -0.5)).toBe(true);
    expect(s.solid(5.5, -10.02, -0.5)).toBe(false);
  });

  it('moves the cage collision with setCage, keeping the same shape object', () => {
    const s = new BaseShape([at('generator', 20, 0, 20)], [cage(-10)]);
    expect(s.setCage(7, -4)).toBe(true);
    expect(s.solid(4.5, -10.02, -1.5)).toBe(false);
    expect(s.solid(4.5, -4.02, -1.5)).toBe(true);
    expect(s.solid(4.02, -3, -1.98)).toBe(true);
    // Up to its top stop: the bounds cover the whole run.
    s.setCage(7, 0);
    expect(s.solid(4.5, -0.02, -1.5)).toBe(true);
    expect(s.solid(4.02, 2, -1.98)).toBe(true);
    expect(s.setCage(99, 0)).toBe(false);
    expect(s.solid(20, 0.5, 20)).toBe(true);
  });

  it('carries a walker standing on its floor', () => {
    const s = new BaseShape([], [cage(-10)]);
    const solid = s.over(() => -1);
    const pl = new Player(4.5, -10, -1.5);
    const input: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
    const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
    for (let i = 0; i < 30; i++) pl.step(1 / 60, input, env, solid);
    for (let y = -10; y < -6; y += 0.05) {
      pl.carry(0.05);
      s.setCage(7, y + 0.05);
      pl.step(1 / 60, input, env, solid);
    }
    expect(pl.y).toBeCloseTo(-6, 2);
    expect(pl.onGround).toBe(true);
  });
});
