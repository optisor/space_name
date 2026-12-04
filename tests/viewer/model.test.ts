import { describe, expect, it } from 'vitest';
import type { OreRecord } from '../../src/planetgen/ore';
import { aimedLump } from '../../src/viewer/model';

const lump = (x: number, y: number, z: number): OreRecord => ({ x, y, z, resource: 0, tier: 0, units: 5 });
const eye = { x: 0, y: 0, z: 0 };
const north = { x: 0, y: 0, z: -1 };

describe('aimedLump', () => {
  it('picks the lump closest to the line of sight', () => {
    const ore = [lump(3, 0, -20), lump(0.5, 0, -30), lump(0, 0, 20)];
    expect(aimedLump(ore, eye, north, 80, 0.1)).toBe(1);
  });

  it('ignores lumps outside the angle or the distance', () => {
    expect(aimedLump([lump(10, 0, -10)], eye, north, 80, 0.1)).toBe(-1);
    expect(aimedLump([lump(0, 0, -90)], eye, north, 80, 0.1)).toBe(-1);
    expect(aimedLump([], eye, north, 80, 0.1)).toBe(-1);
  });

  it('works looking up and down', () => {
    expect(aimedLump([lump(0, -10, 0), lump(0, 10, 0)], eye, { x: 0, y: -1, z: 0 }, 80, 0.1)).toBe(0);
  });
});
