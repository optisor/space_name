import { afterAll, describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BUILT_LAYER, evalCell, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { BASALT, INTRUSION } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import { restoredY } from '../../src/geology/structure';
import { registerLandform, unregisterLandform } from '../../src/landforms';
import { GENERATOR_VERSION, generateParts } from '../../src/planetgen/generate';
import { HeightField } from '../../src/planetgen/heightField';
import { chooseLandingAreas, flattenPads } from '../../src/planetgen/landing';
import { generateHeights } from '../../src/planetgen/terrain';
import { testModules, testType } from './fakes';

const grid = { size: 1024, spacing: 8 };

// Registered at load: describe bodies run at collection time, before beforeAll.
testModules.forEach(registerLandform);
afterAll(() => testModules.forEach((m) => unregisterLandform(m.id)));

describe('generation with landforms', () => {
  const type = testType(PLANET_TYPES.storm, [150, 400]);
  const parts = () => generateParts(11, 'storm', { grid, depth: 40, type });

  it('stores the landforms and their scale in the geology', () => {
    const g = parts().geology;
    expect(GENERATOR_VERSION).toBe(5);
    expect(g.landforms.map((l) => l.id).sort()).toEqual(['testBuilt', 'testCut', 'testRaised']);
    expect(g.landformScale).toBeGreaterThan(0);
  });

  it('fills a built landform with its own material above the base surface', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 552, 522, c);
    expect(c.bandCount).toBe(1);
    expect(c.bands[0].fill).toBe(BASALT);
    expect(c.surface).toBeGreaterThan(c.base + 4);
    evalCell(g, c, c.surface - 1, info);
    expect(info.material).toBe(BASALT);
    expect(info.layer).toBe(BUILT_LAYER);
    evalCell(g, c, c.base - 10, info);
    expect(info.layer).not.toBe(BUILT_LAYER);
  });

  it('runs cell hooks: the pipe through the cone is intrusion rock', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 514, 514, c);
    expect(c.hookCount).toBe(1);
    evalCell(g, c, c.surface - 2, info);
    expect(info.material).toBe(INTRUSION);
  });

  it('lifts the layers under a raised landform, fading out with depth', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 256, 256, c);
    expect(c.lift).toBeCloseTo(40 * g.landformScale, 6);
    expect(c.liftDepth).toBe(120);
    const y = c.surface - 30;
    evalCell(g, c, y, info);
    expect(info.yr).toBeCloseTo(restoredY(g.faults, c.fold, 256, y, 256) - c.lift * (1 - 30 / 120), 6);
  });

  it('cuts without changing the rock: pit walls are ordinary layers', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 768, 768, c);
    expect(c.surface).toBeLessThan(c.base - 8);
    expect(c.bandCount).toBe(0);
    evalCell(g, c, c.surface - 6, info);
    expect(info.layer).not.toBe(BUILT_LAYER);
  });

  it('keeps landing pads off ground a landform forbids', () => {
    for (const a of parts().landingAreas) expect(Math.hypot(a.x - 512, a.z - 512)).toBeGreaterThanOrEqual(100);
  });

  it('builds the volume under the final surface and runs dikes down to its bottom', () => {
    const p = parts(), g = p.geology;
    const { min, max } = p.heights.minMax();
    expect(g.grid.yTop).toBeGreaterThanOrEqual(max);
    expect(g.grid.yBottom).toBeLessThanOrEqual(min - 40);
    for (const it of g.intrusions) if (it.kind === 'dike') expect(it.bottom).toBe(g.grid.yBottom);
  });

  it('gives asteroids exactly the base terrain plus pads', () => {
    const p = generateParts(4, 'asteroid', { grid, depth: 20 });
    const base = generateHeights(4, PLANET_TYPES.asteroid, grid);
    flattenPads(base, chooseLandingAreas(base, 4, PLANET_TYPES.asteroid));
    expect(Buffer.from(p.heights.data.buffer).equals(Buffer.from(base.data.buffer))).toBe(true);
    expect(p.geology.landforms).toEqual([]);
  });
});

describe('regolith', () => {
  it('is absent on ground steeper than 45 degrees', () => {
    const base = generateHeights(3, PLANET_TYPES.moon, { size: 64, spacing: 2 });
    const geo = buildGeology(3, PLANET_TYPES.moon, base, 20);
    const c = newColumn(geo);
    const ramp = new HeightField(64, 2);
    for (let k = 0; k < ramp.n; k++) for (let i = 0; i < ramp.n; i++) ramp.setHeight(i, k, i * 2 * 1.2);
    prepareColumn(geo, ramp, 30, 30, c);
    expect(c.regolith).toBe(0);
    prepareColumn(geo, base, 30, 30, c);
    expect(c.regolith).toBeGreaterThan(0);
  });
});
