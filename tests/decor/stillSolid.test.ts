import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField } from '../../src/decor/field';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { H, R, STRIDE, X, Y, Z } from '../../src/decor/shape';
import { NO_SHAPE } from '../../src/game/baseShape';
import { Player, type MoveEnv, type MoveInput } from '../../src/game/player';
import { stillSolidOf } from '../../src/game/stillSolid';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const world: DecorWorld = {
  seed: 11, typeId: 'asteroid', size: 4000, style: WORLD_LOOKS.asteroid.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
};
const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
/** Flat ground at y 0, as the dug world's solidity reads it. */
const dig = { solidAt: (_x: number, y: number) => -y };

/** The field round square (52, 48) of an asteroid (whose boulders are big) and its tallest big piece there. */
function boulder(): { f: DecorField; x: number; z: number; r: number } {
  const f = new DecorField(world), S = T.decor.square;
  f.want(52.5 * S, 48.5 * S, 0);
  const { data } = f.liveSquare(52, 48, BIG);
  let best = 0;
  for (let o = 0; o < data.length; o += STRIDE) if (data[o + H] > data[best + H]) best = o;
  expect(data[best + H]).toBeGreaterThan(1.5);
  expect(data[best + Y]).toBeCloseTo(0, 3);
  return { f, x: data[best + X], z: data[best + Z], r: data[best + R] };
}
/** Walks along +x from 3 m short of the boulder's edge for 8 s; where the walker ends. */
function walkAt(b: ReturnType<typeof boulder>, decor: DecorField | null): number {
  const solid = stillSolidOf(() => NO_SHAPE, () => decor, () => dig);
  const p = new Player(b.x - b.r - 3, 0, b.z);
  const input: MoveInput = { forward: 1, strafe: 0, run: false, jump: false, yaw: -Math.PI / 2 };
  for (let t = 0; t < 8; t += 1 / 60) p.step(1 / 60, input, env, solid);
  return p.x;
}

describe("the session's still world (surface decor design, 4)", () => {
  it('stops the walker at a decor boulder', () => {
    const b = boulder();
    expect(walkAt(b, b.f)).toBeLessThan(b.x - b.r * 0.5);
  });

  it('lets the walker through where there is no decor', () => {
    const b = boulder();
    expect(walkAt(b, null)).toBeGreaterThan(b.x + b.r);
  });
});
