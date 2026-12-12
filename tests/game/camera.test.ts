import { describe, expect, it } from 'vitest';
import { shoulderDistance } from '../../src/game/camera';

const eye = { x: 0, y: 10, z: 0 };
/** Looking along −x, so "behind" is +x. */
const dir = { x: -1, y: 0, z: 0 };
const open = () => -1;

describe('shoulderDistance', () => {
  it('gives the wanted distance in open ground', () => {
    expect(shoulderDistance(eye, dir, open, 2.6, 0.3)).toBe(2.6);
  });

  it('pulls in before a wall behind', () => {
    const wall = (x: number) => (x > 1 ? 1 : -1);
    const d = shoulderDistance(eye, dir, wall, 2.6, 0.3);
    expect(d).toBeGreaterThan(0.75);
    expect(d).toBeLessThan(0.95);
  });

  it('stops at the nearest distance against a touching wall', () => {
    const wall = (x: number) => (x > 0.05 ? 1 : -1);
    expect(shoulderDistance(eye, dir, wall, 2.6, 0.3)).toBe(0.3);
  });

  it('counts unknown ground as solid', () => {
    const unknown = (x: number) => (x > 1.5 ? NaN : -1);
    expect(shoulderDistance(eye, dir, unknown, 2.6, 0.3)).toBeLessThan(1.5);
  });

  it('follows the side offset', () => {
    // A wall to the right (+z) only: straight back is clear, but the offset swings into it.
    const wall = (_x: number, _y: number, z: number) => (z > 0.3 ? 1 : -1);
    const side = { x: 0, y: 0, z: 0.6 };
    expect(shoulderDistance(eye, dir, wall, 2.6, 0.3)).toBe(2.6);
    expect(shoulderDistance(eye, dir, wall, 2.6, 0.3, side)).toBeLessThan(1.3);
  });
});
