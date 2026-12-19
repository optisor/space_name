import { describe, expect, it } from 'vitest';
import { KIND } from '../../src/decor/kinds';
import { STRIDE, inPiece } from '../../src/decor/shape';
import { Player, type MoveEnv, type MoveInput, type Solidity } from '../../src/game/player';

/** Flat ground at y 0 and the given pieces. */
const world = (pieces: number[][]): Solidity => {
  const a = Float32Array.from(pieces.flat());
  return (x, y, z) => {
    for (let o = 0; o < a.length; o += STRIDE) if (inPiece(a, o, x, y, z)) return 1;
    return -y;
  };
};
/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const dome = (x: number, r: number, h: number) => [x, 0, 0, r, h, 0, 0, 0.5, 1, KIND.rock, 0, 0, 2 * r, 0];
const column = (x: number, r: number, h: number) => [x, 0, 0, r, h, 0, 0, 0.5, 1, KIND.basalt, 0, 0, 2 * r, 0];
const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
/** Walks along +x (yaw −π/2 faces +x) for `s` seconds. */
const walk = (p: Player, s: Solidity, seconds: number, jump = false) => {
  const input: MoveInput = { forward: 1, strafe: 0, run: false, jump, yaw: -Math.PI / 2 };
  for (let t = 0; t < seconds; t += 1 / 60) p.step(1 / 60, input, env, s);
};

describe('walking among decor (surface decor design, 4)', () => {
  it('is stopped by a boulder taller than its step', () => {
    const p = new Player(0, 0, 0), s = world([dome(4, 1.5, 1.4)]);
    walk(p, s, 6);
    expect(p.x).toBeLessThan(4 - 1.5 * 0.5);
    expect(p.y).toBeLessThan(0.1);
  });

  it('steps over a pebble lower than its step', () => {
    const p = new Player(0, 0, 0), s = world([dome(3, 0.3, 0.2)]);
    walk(p, s, 6);
    expect(p.x).toBeGreaterThan(5);
  });

  it('stands on a basalt column\'s flat top', () => {
    const p = new Player(0, 0.8, 3), s = world([column(3, 0.5, 0.8)]);
    p.x = 3;
    p.z = 0;
    for (let t = 0; t < 1; t += 1 / 60) p.step(1 / 60, { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 }, env, s);
    expect(p.y).toBeCloseTo(0.8, 1);
    expect(p.onGround).toBe(true);
  });
});
