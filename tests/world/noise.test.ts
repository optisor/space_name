import { describe, expect, it } from 'vitest';
import { columnNoise3, fbm2, fbm3, resetColumnNoise3, valueNoise2, valueNoise3 } from '../../src/world/noise';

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

describe('valueNoise3', () => {
  it('stays in [0, 1] and repeats for the same input', () => {
    for (let i = 0; i < 500; i++) {
      const x = i * 0.37, y = i * 0.11 - 7, z = i * 0.73 + 3;
      const v = valueNoise3(x, y, z, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(valueNoise3(x, y, z, 5)).toBe(v);
    }
  });
  it('is continuous and depends on every axis and the seed', () => {
    const a = valueNoise3(1.3, 2.7, 4.1, 9);
    expect(Math.abs(valueNoise3(1.3001, 2.7, 4.1, 9) - a)).toBeLessThan(0.01);
    expect(valueNoise3(1.3, 2.7, 9.6, 9)).not.toBe(a);
    expect(valueNoise3(1.3, 2.7, 4.1, 10)).not.toBe(a);
  });
});

describe('fbm3', () => {
  it('stays in [0, 1]', () => {
    for (let i = 0; i < 200; i++) {
      const v = fbm3(i * 0.5, i * 0.25, -i * 0.3, 2, 4);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe('columnNoise3', () => {
  it('matches valueNoise3 for cells stepping down, up and jumping in one column', () => {
    const cache = new Float64Array(3);
    for (const [x, z, seed] of [[3.7, -9.2, 11], [0.25, 0.5, 4], [-14.9, 22.1, 99]]) {
      resetColumnNoise3(cache, 0);
      const ys = [...Array.from({ length: 40 }, (_, i) => 6 - i * 0.37), ...Array.from({ length: 30 }, (_, i) => -8 + i * 0.41), 40.3, -33.3, 7.7];
      for (const y of ys) expect(columnNoise3(cache, 0, x, y, z, seed)).toBeCloseTo(valueNoise3(x, y, z, seed), 12);
    }
  });
});
