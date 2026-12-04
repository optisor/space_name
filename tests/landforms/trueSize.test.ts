import { afterAll, describe, expect, it } from 'vitest';
import { PLANET_TYPES, type PlanetType } from '../../src/data/planetTypes';
import { newColumn, prepareColumn } from '../../src/geology/column';
import { SAND } from '../../src/geology/materials';
import { MAX_GROWTH } from '../../src/landforms/apply';
import { registerLandform, unregisterLandform } from '../../src/landforms';
import type { Landform, LandformId, LandformModule } from '../../src/landforms/types';
import { generateParts } from '../../src/planetgen/generate';
import { testRaised, testType } from './fakes';

const mound = (l: Landform, x: number, z: number) => {
  const q = Math.hypot(x - l.x, z - l.z) / l.radius;
  return q < 1 ? l.size * (1 - q * q) ** 2 : 0;
};

/** A 10 m sand mound three quarters of the way in that keeps its true size. */
const testTrue: LandformModule = {
  id: 'testTrue' as LandformId, name: 'Test mound', kind: 'built', unscaled: true,
  place: (ctx) => [{ id: 'testTrue' as LandformId, x: ctx.base.size * 0.75, z: ctx.base.size * 0.75, radius: 60, size: 10, angle: 0, seed: 1, data: [] }],
  height: (l, x, z, h) => h + mound(l, x, z),
  fill: (l, x, z) => (mound(l, x, z) > 0 ? SAND : 0),
  noPads: (l, x, z) => Math.hypot(x - l.x, z - l.z) < l.radius + 40,
  inside: (l, x, z) => mound(l, x, z) > 0,
};

// Registered at load: describe bodies run at collection time.
registerLandform(testRaised);
registerLandform(testTrue);
afterAll(() => {
  unregisterLandform('testRaised');
  unregisterLandform('testTrue');
});

describe('true-size landforms', () => {
  // Far more relief than the dome can give, so the fit scales the dome by the most it may.
  const type: PlanetType = { ...testType(PLANET_TYPES.storm, [900, 1000]), landforms: { testRaised: 1, testTrue: 1 } as PlanetType['landforms'] };
  const p = generateParts(11, 'storm', { grid: { size: 1024, spacing: 8 }, depth: 40, type });

  it('scale the other landforms but keep their own height', () => {
    expect(p.geology.landformScale).toBe(MAX_GROWTH);
    const c = newColumn(p.geology);
    prepareColumn(p.geology, p.heights, 256, 256, c);
    expect(c.lift).toBeCloseTo(40 * MAX_GROWTH, 6);
    prepareColumn(p.geology, p.heights, 768, 768, c);
    expect(c.surface - c.base).toBeCloseTo(10, 1);
  });

  it('lay their own band at true thickness', () => {
    const c = newColumn(p.geology);
    prepareColumn(p.geology, p.heights, 768, 768, c);
    expect(c.bandCount).toBe(1);
    expect(c.bands[0].fill).toBe(SAND);
    expect(c.bands[0].top - c.bands[0].bottom).toBeCloseTo(10, 1);
  });
});
