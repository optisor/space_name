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

describe('the lander and the lift towers (solid things)', () => {
  const c = Math.SQRT1_2;

  it('makes the lander solid in its real shape: body, legs and pads, open between the legs', () => {
    expect(extent('lander')).toEqual({ hx: 2.4, hz: 2.4, height: 4.2 });
    expect(solidIn('lander', 0, 1.8, 0)).toBe(true);              // the descent stage
    expect(solidIn('lander', 0, 3, 1.1)).toBe(true);              // the cabin
    expect(solidIn('lander', 0, 0.5, 0)).toBe(false);             // under the nozzle
    expect(solidIn('lander', 1.2, 1, 0)).toBe(false);             // under the stage, between the legs
    expect(solidIn('lander', 2 * c, 0.05, 2 * c)).toBe(true);     // a foot pad
    expect(solidIn('lander', 1.65 * c, 1, 1.65 * c)).toBe(true);  // a leg half way down
    expect(solidIn('lander', 0, 1, 2)).toBe(false);               // the hatch side, between two legs
    expect(solidIn('lander', 0, 4.4, 0)).toBe(false);             // the mast is not solid
  });

  it('stops a walker at a lander leg from every side outside it, and lets one stand on a pad', () => {
    const s = new BaseShape([at('lander', 0, 0, 0)]).over(FLAT), fx = 2 * c, fz = 2 * c;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8, sx = fx + 3 * Math.cos(a), sz = fz + 3 * Math.sin(a);
      if (Math.hypot(sx, sz) < 3.2) continue; // starts under the lander's body
      const pl = new Player(sx, 0, sz);
      walk(pl, s, Math.atan2(Math.cos(a), Math.sin(a)), 3);
      expect(Math.hypot(pl.x - fx, pl.z - fz)).toBeGreaterThan(0.25);
    }
    // On a pad's outer half, clear of its leg (which leans in toward the body), the feet rest on the pad's top.
    const pl = new Player(fx + 0.47 * c, 0.2, fz + 0.47 * c);
    const still: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
    for (let i = 0; i < 30; i++) pl.step(1 / 60, still, { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true }, s);
    expect(pl.y).toBeCloseTo(0.1, 1);
  });

  it("makes a lift's tower solid: its legs, its rings and braced sides, its head; the cage's sides stay open", () => {
    expect(extent('tower')).toEqual({ hx: 0.6, hz: 0.6, height: 5.3 });
    expect(extent('bigtower')).toEqual({ hx: 1.1, hz: 1.1, height: 5.3 });
    expect(solidIn('tower', 0.46, 1, 0.46)).toBe(true);   // a leg, in the footprint's corner
    expect(solidIn('tower', 0.55, 1, 0.55)).toBe(true);   // the same leg, grown out past the footprint
    expect(solidIn('tower', 0.38, 1, 0.38)).toBe(false);  // inside the cage
    expect(solidIn('tower', 0, 1, 0.46)).toBe(false);     // the open side under the ring
    expect(solidIn('tower', 0, 2.48, 0.47)).toBe(true);   // the lower ring
    expect(solidIn('tower', 0, 3.5, -0.47)).toBe(true);   // a braced side
    expect(solidIn('tower', 0, 3.5, 0)).toBe(false);      // the middle, where the cable runs
    expect(solidIn('tower', 0.3, 5.2, 0)).toBe(true);     // the head frame
    expect(solidIn('bigtower', 0.96, 1, -0.96)).toBe(true);
    expect(solidIn('bigtower', 0, 1, 0.96)).toBe(false);
  });

  it('leaves a parked cage at the top stop as roomy as before', () => {
    const shape = new BaseShape([at('tower', 0.5, 0, 0.5)], [{ id: 1, x: 0, z: 0, y0: -10, top: 1, y: 0 }]);
    const pl = new Player(0.5, 0, 0.5);
    walk(pl, shape.over(FLAT), Math.PI, 2); // out through the +z side
    expect(pl.z).toBeGreaterThan(1.5);
  });
});

describe('the big reactor is solid in its shape (reactors design)', () => {
  it('has its block, dome, hall and radiator field, and open air over the hall and the fins', () => {
    expect(extent('bigreactor')).toEqual({ hx: 8, hz: 4, height: 8 });
    expect(solidIn('bigreactor', -6, 4, 0)).toBe(true);    // the containment block
    expect(solidIn('bigreactor', -4.5, 7.5, 0)).toBe(true);  // the dome's top
    expect(solidIn('bigreactor', -7.8, 7.5, 3.8)).toBe(false); // beside the dome, over the block's corner
    expect(solidIn('bigreactor', 0.2, 3, 0)).toBe(true);    // the turbine hall
    expect(solidIn('bigreactor', 0.2, 4.5, 0)).toBe(false);  // over the hall
    expect(solidIn('bigreactor', 5, 5, 0)).toBe(true);      // the radiator field
    expect(solidIn('bigreactor', 5, 6, 0)).toBe(false);     // over the fins
    expect(solidIn('smr', -0.5, 3.4, 0)).toBe(true);        // the SMR's can and dome, to its full height
    expect(solidIn('smr', 1.4, 2.9, 1.4)).toBe(true);       // its radiator bank, up to the fins' top
    expect(solidIn('smr', 1.4, 3.4, 1.4)).toBe(false);      // open air over its fins
  });
});
