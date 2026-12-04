import { describe, expect, it } from 'vitest';
import { fbm2, valueNoise2 } from '../../src/world/noise';

describe('valueNoise2', () => {
  it('is deterministic and in [0, 1]', () => {
    for (let i = 0; i < 100; i++) {
      const v = valueNoise2(i * 0.37, i * -0.21, 5);
      expect(v).toBe(valueNoise2(i * 0.37, i * -0.21, 5));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it('is continuous', () => {
    const a = valueNoise2(3.5, 2.25, 1), b = valueNoise2(3.5001, 2.25, 1);
    expect(Math.abs(a - b)).toBeLessThan(0.01);
  });
});

describe('fbm2', () => {
  it('stays in [0, 1] and depends on the seed', () => {
    let differs = false;
    for (let i = 0; i < 100; i++) {
      const v = fbm2(i * 0.13, i * 0.07, 11);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      if (v !== fbm2(i * 0.13, i * 0.07, 12)) differs = true;
    }
    expect(differs).toBe(true);
  });
});
