import { describe, expect, it } from 'vitest';
import { HeightField } from '../../src/planetgen/heightField';
import { generateHeights } from '../../src/planetgen/terrain';
import { PLANET_TYPES } from '../../src/data/planetTypes';

function ramp(): HeightField {
  // 8 m square, 2 m spacing → 5 × 5 samples; height = x / 2 (a slope of 26.57°)
  const f = new HeightField(8, 2);
  for (let k = 0; k < f.n; k++) for (let i = 0; i < f.n; i++) f.setHeight(i, k, i);
  return f;
}

describe('HeightField', () => {
  it('has n = size / spacing + 1 samples per side', () => {
    expect(new HeightField(8, 2).n).toBe(5);
    expect(new HeightField(4000, 2).data.length).toBe(2001 * 2001);
  });
  it('stores heights in 2 cm steps, up to about 655 m either way', () => {
    const f = new HeightField(8, 2);
    f.setHeight(1, 1, 12.3456);
    expect(f.get(1, 1)).toBeCloseTo(12.34, 6);
    f.setHeight(2, 2, 600);
    f.setHeight(3, 3, -600);
    expect(f.get(2, 2)).toBe(600);
    expect(f.get(3, 3)).toBe(-600);
    expect(f.minMax()).toEqual({ min: -600, max: 600 });
  });
  it('matches grid points and interpolates between them', () => {
    const f = ramp();
    expect(f.height(4, 4)).toBeCloseTo(2, 6);
    expect(f.height(3, 1)).toBeCloseTo(1.5, 6);
    expect(f.height(8, 8)).toBeCloseTo(4, 6);
  });
  it('measures slope', () => {
    expect(ramp().slopeDeg(4, 4)).toBeCloseTo(26.57, 1);
  });
  it('eases into a flat plain at the lowest height past the edge', () => {
    const f = ramp();
    expect(f.minMax()).toEqual({ min: 0, max: 4 });
    expect(f.height(8 + 1000, 4)).toBeCloseTo(0, 6);
    expect(f.height(-500, -500)).toBeCloseTo(0, 6);
    const near = f.height(8.5, 4);
    expect(near).toBeLessThanOrEqual(4);
    expect(near).toBeGreaterThan(3.9);
  });
  it('updates the cached range after edits', () => {
    const f = ramp();
    f.minMax();
    f.setHeight(0, 0, -3);
    expect(f.minMax().min).toBeCloseTo(-3, 6);
  });
});

describe('generateHeights', () => {
  const opts = { size: 200, spacing: 2 };
  it('is deterministic per seed', () => {
    const a = generateHeights(5, PLANET_TYPES.moon, opts), b = generateHeights(5, PLANET_TYPES.moon, opts);
    expect(a.data).toEqual(b.data);
    expect(generateHeights(6, PLANET_TYPES.moon, opts).data).not.toEqual(a.data);
  });
  it('stays within the type amplitude', () => {
    const t = PLANET_TYPES.asteroid;
    const { min, max } = generateHeights(9, t, opts).minMax();
    expect(Math.max(-min, max)).toBeLessThanOrEqual(t.amp + t.macroAmp);
  });
});
