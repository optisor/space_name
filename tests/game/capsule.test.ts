import { describe, expect, it } from 'vitest';
import { CAP, inCapsule, segDist2 } from '../../src/game/capsule';

describe('capsules', () => {
  it('measures to the nearest point of the axis, ends included', () => {
    const c = new Float64Array([0, 0, 0, 2, 0, 0, 0.5]);
    expect(CAP).toBe(7);
    expect(segDist2(c, 0, 1, 1, 0)).toBeCloseTo(1, 9);
    expect(segDist2(c, 0, 3, 0, 0)).toBeCloseTo(1, 9);
    expect(segDist2(c, 0, -1, 0, 1)).toBeCloseTo(2, 9);
    expect(inCapsule(c, 0, 1, 0.49, 0)).toBe(true);
    expect(inCapsule(c, 0, 1, 0.51, 0)).toBe(false);
  });

  it('treats a capsule with both ends at one point as a ball, and reads the capsule at its offset', () => {
    const c = new Float64Array([9, 9, 9, 9, 9, 9, 0.1, 1, 1, 1, 1, 1, 1, 0.3]);
    expect(inCapsule(c, CAP, 1, 1.29, 1)).toBe(true);
    expect(inCapsule(c, CAP, 1, 1.31, 1)).toBe(false);
    expect(inCapsule(c, 0, 1, 1.29, 1)).toBe(false);
  });
});
