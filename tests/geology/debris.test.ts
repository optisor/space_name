import { afterAll, describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BUILT_LAYER, CAVE, RUBBLE_LAYER, evalCell, fillColumn, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { BRECCIA, SAND, TALUS, material } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import { landformModule, registerLandform, unregisterLandform } from '../../src/landforms';
import type { Landform, LandformId, LandformModule } from '../../src/landforms/types';
import { generateHeights } from '../../src/planetgen/terrain';

const q = (l: Landform, x: number, z: number) => Math.hypot(x - l.x, z - l.z) / l.radius;

/** A bowl `size` deep with a 30 m breccia lens under its floor. */
const testBowl: LandformModule = {
  id: 'testBowl' as LandformId, name: 'Test bowl', kind: 'cut',
  place: () => [],
  height: (l, x, z, h) => (q(l, x, z) < 1 ? h - l.size * (1 - q(l, x, z) ** 2) : h),
  rubble: (l, x, z) => (q(l, x, z) < 1 ? 30 * (1 - q(l, x, z) ** 2) : 0),
  inside: (l, x, z) => q(l, x, z) < 1,
};

/** A sand mound `size` tall. */
const testMound: LandformModule = {
  id: 'testMound' as LandformId, name: 'Test mound', kind: 'built',
  place: () => [],
  height: (l, x, z, h) => (q(l, x, z) < 1 ? h + l.size * (1 - q(l, x, z) ** 2) : h),
  fill: (l, x, z) => (q(l, x, z) < 1 ? SAND : 0),
  inside: (l, x, z) => q(l, x, z) < 1,
};

/** Ground raised `size` with no fill of its own, lifting the layers under it. */
const testLift: LandformModule = {
  id: 'testLift' as LandformId, name: 'Test lift', kind: 'built',
  place: () => [],
  height: (l, x, z, h) => (q(l, x, z) < 1 ? h + l.size * (1 - q(l, x, z) ** 2) : h),
  uplift: (l, x, z) => (q(l, x, z) < 1 ? l.size * (1 - q(l, x, z) ** 2) : 0),
  inside: (l, x, z) => q(l, x, z) < 1,
};

registerLandform(testBowl);
registerLandform(testLift);
registerLandform(testMound);
afterAll(() => {
  unregisterLandform('testBowl');
  unregisterLandform('testLift');
  unregisterLandform('testMound');
});

const one = (id: string, x: number, z: number, radius: number, size: number): Landform =>
  ({ id: id as LandformId, x, z, radius, size, angle: 0, seed: 1, data: [] });

/** A real moon with these landforms laid on it by hand, at scale 1. */
function world(list: Landform[]) {
  const heights = generateHeights(5, PLANET_TYPES.moon, { size: 1024, spacing: 4 });
  const g = buildGeology(5, PLANET_TYPES.moon, heights, 40);
  g.landforms = list;
  g.landformScale = 1;
  for (let k = 0; k < heights.n; k++)
    for (let i = 0; i < heights.n; i++) {
      const x = i * heights.spacing, z = k * heights.spacing;
      let h = heights.get(i, k);
      for (const l of list) if (Math.abs(x - l.x) <= l.radius && Math.abs(z - l.z) <= l.radius) h = landformModule(l.id).height(l, x, z, h);
      heights.setHeight(i, k, h);
    }
  return { g, heights, c: newColumn(g), info: newCellInfo() };
}

describe('talus in the volume', () => {
  it('is a loose, porous material with the gravel look', () => {
    expect(material(TALUS)).toMatchObject({ key: 'talus', name: 'Talus', hardness: 1, solid: true, porous: true });
  });

  it('lies on top of everything, with built bands hung below it', () => {
    const { g, heights, c, info } = world([one('testMound', 512, 512, 100, 12)]);
    prepareColumn(g, heights, 512, 512, c, 6);
    expect(c.talus).toBe(6);
    expect(c.bands[0].top).toBeCloseTo(c.surface - 6, 6);
    evalCell(g, c, c.surface - 1, info);
    expect(info.material).toBe(TALUS);
    expect(info.layer).toBe(BUILT_LAYER);
    expect(info.ore).toBe(0);
    evalCell(g, c, c.surface - 8, info);
    expect(info.material).toBe(SAND);
  });

  it('is read from the talus grid at the column centre', () => {
    const { g, heights } = world([]);
    const talus = new Float32Array(heights.n * heights.n);
    const ci = 100, ck = 120, x = (ci + 0.5) * g.grid.cell, z = (ck + 0.5) * g.grid.cell;
    talus[Math.round(z / heights.spacing) * heights.n + Math.round(x / heights.spacing)] = 9;
    const top = (grid: Float32Array | null) => {
      const out = new Uint8Array(g.grid.ny * 3);
      fillColumn(g, heights, ci, ck, newColumn(g), newCellInfo(), out, grid);
      let j = 0;
      while (!material(out[j * 3]).solid) j++;
      return out[j * 3];
    };
    expect(top(talus)).toBe(TALUS);
    expect(top(null)).not.toBe(TALUS);
  });
});

describe('breccia lenses', () => {
  it('lie under a floor, below the regolith, with no ore or caves', () => {
    const { g, heights, c, info } = world([one('testBowl', 512, 512, 150, 20)]);
    prepareColumn(g, heights, 512, 512, c);
    expect(c.rubbleBottom).toBeCloseTo(c.surface - 30, 1);
    for (let d = Math.ceil(c.regolith) + 1; d < 29; d += 2) {
      evalCell(g, c, c.surface - d, info);
      expect(info.material).toBe(BRECCIA);
      expect(info.layer).toBe(RUBBLE_LAYER);
      expect(info.ore).toBe(0);
      expect(info.cave).toBe(CAVE.none);
    }
    evalCell(g, c, c.surface - 32, info);
    expect(info.layer).not.toBe(RUBBLE_LAYER);
  });

  it('hang from the floor they formed under, not from later ground', () => {
    const { g, heights, c } = world([one('testBowl', 512, 512, 150, 20), one('testMound', 512, 512, 60, 12)]);
    prepareColumn(g, heights, 512, 512, c);
    expect(c.rubbleBottom).toBeCloseTo(c.surface - 12 - 30, 1);
  });

  it('move up with ground a later landform raises, instead of filling it', () => {
    const { g, heights, c, info } = world([one('testBowl', 512, 512, 150, 20), one('testLift', 512, 512, 60, 20)]);
    prepareColumn(g, heights, 512, 512, c);
    // The 30 m lens rides up with the 20 m of new ground, so it stays 30 m thick and ends at the surface.
    expect(c.rubbleTop).toBeCloseTo(c.surface, 1);
    expect(c.rubbleBottom).toBeCloseTo(c.surface - 30, 1);
    evalCell(g, c, c.surface - 40, info);
    expect(info.layer).not.toBe(RUBBLE_LAYER);
    evalCell(g, c, c.surface - 15, info);
    expect(info.layer).toBe(RUBBLE_LAYER);
  });
});
