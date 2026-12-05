import { afterAll, describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { evalCell, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { IMPACT_MELT } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import { findAnchors } from '../../src/landforms/anchors';
import { applyLandforms, fitScale, MAX_GROWTH, moduleSeed } from '../../src/landforms/apply';
import { ORDER, landformModule, landformsNear, orderedModules, registerLandform, unregisterLandform } from '../../src/landforms';
import { cells, pathDistance, spread, sstep, wander, type CellHit, type PathHit } from '../../src/landforms/shape';
import { generateHeights } from '../../src/planetgen/terrain';
import { testModules, testType } from './fakes';

const grid = { size: 1024, spacing: 8 };

// Registered at load, because the applyLandforms suite builds its result while the tests are being collected.
testModules.forEach(registerLandform);
afterAll(() => testModules.forEach((m) => unregisterLandform(m.id)));

describe('shape helpers', () => {
  it('steps smoothly either way', () => {
    expect(sstep(0, 10, -1)).toBe(0);
    expect(sstep(0, 10, 5)).toBeCloseTo(0.5, 6);
    expect(sstep(10, 0, 0)).toBe(1);
  });
  it('measures distance and progress along a path', () => {
    const hit: PathHit = { d: 0, along: 0 };
    pathDistance([9, 0, 0, 100, 0, 100, 100], 1, 50, 10, hit);
    expect(hit.d).toBeCloseTo(10, 6);
    expect(hit.along).toBeCloseTo(50, 6);
    pathDistance([9, 0, 0, 100, 0, 100, 100], 1, 110, 50, hit);
    expect(hit.d).toBeCloseTo(10, 6);
    expect(hit.along).toBeCloseTo(150, 6);
  });
  it('splits space into cells with the nearest centre first', () => {
    const hit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 } as CellHit;
    for (let i = 0; i < 50; i++) {
      cells(i * 0.37, i * 0.61, 5, hit);
      expect(hit.d1).toBeLessThanOrEqual(hit.d2);
      expect(hit.id).toBeGreaterThanOrEqual(0);
      expect(hit.id).toBeLessThan(1);
    }
  });
  it('keeps wandering paths on the planet and spread points apart', () => {
    const pts = wander(mulberry32(3), 500, 500, 0, 3000, 40, 0.5, 1000);
    for (let i = 0; i < pts.length; i++) {
      expect(pts[i]).toBeGreaterThanOrEqual(0);
      expect(pts[i]).toBeLessThanOrEqual(1000);
    }
    const list = Array.from({ length: 40 }, (_, i) => ({ x: (i % 8) * 30, z: Math.floor(i / 8) * 30 }));
    const picked = spread(list, 10, 70, mulberry32(4));
    for (const a of picked) for (const b of picked) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(70);
  });
});

describe('registry', () => {
  it('registers every landform in ORDER exactly once', () => {
    const ids = orderedModules().map((m) => m.id).filter((id) => !id.startsWith('test'));
    expect(ids).toEqual([...ORDER]);
  });
  it('orders modules, with unknown ids last, and rejects unknown lookups', () => {
    const ids = orderedModules().map((m) => m.id);
    expect(ids.slice(-3)).toEqual(['testBuilt', 'testCut', 'testRaised']);
    expect(() => landformModule('nope')).toThrow('Unknown landform: nope');
  });
  it('gives each module its own stable seed', () => {
    expect(moduleSeed(7, 'canyon')).toBe(moduleSeed(7, 'canyon'));
    expect(moduleSeed(7, 'canyon')).not.toBe(moduleSeed(7, 'crater'));
    expect(moduleSeed(7, 'canyon')).not.toBe(moduleSeed(8, 'canyon'));
  });
});

describe('fitScale', () => {
  const base = new Float64Array([0, 10, 20]);
  const final = new Float64Array([0, 10, 220]);
  it('keeps 1 inside the range, shrinks when too tall and grows when too flat', () => {
    expect(fitScale(base, final, [100, 300])).toBe(1);
    const down = fitScale(base, final, [50, 120]);
    expect(20 + down * 200).toBeLessThanOrEqual(120.001);
    const up = fitScale(base, final, [300, 400]);
    expect(20 + up * 200).toBeGreaterThanOrEqual(299.999);
    expect(fitScale(base, final, [900, 1000])).toBe(MAX_GROWTH);
  });
});

describe('applyLandforms', () => {
  const storm = PLANET_TYPES.storm;
  const base = generateHeights(11, storm, grid);
  const type = testType(storm, [150, 200]);
  const geology = buildGeology(11, type, base, 40);
  const result = applyLandforms(11, type, geology, base);

  it('places each module once and fits the relief', () => {
    expect(result.landforms.map((l) => l.id).sort()).toEqual(['testBuilt', 'testCut', 'testRaised']);
    expect(result.scale).toBeGreaterThan(0);
    expect(result.scale).toBeLessThanOrEqual(MAX_GROWTH);
    const { min, max } = result.heights.minMax();
    expect(max - min).toBeLessThanOrEqual(200.1);
    // Below the growth cap the fit must reach the range; at the cap this small test planet may stay flatter.
    if (result.scale < MAX_GROWTH) expect(max - min).toBeGreaterThanOrEqual(149.9);
  });

  it('changes heights only inside the landforms', () => {
    const changed = (x: number, z: number) => Math.abs(result.heights.height(x, z) - base.height(x, z)) > 0.05;
    expect(changed(512, 512)).toBe(true);
    expect(changed(256, 256)).toBe(true);
    expect(changed(768, 768)).toBe(true);
    expect(changed(100, 900)).toBe(false);
  });

  it('leaves the base untouched when the type has no relief', () => {
    const plain = applyLandforms(11, testType(storm, null), geology, base);
    expect(plain.landforms).toEqual([]);
    expect(plain.scale).toBe(1);
    expect([...plain.heights.data]).toEqual([...base.data]);
  });

  it('gives the same result every time', () => {
    const again = applyLandforms(11, type, buildGeology(11, type, base, 40), base);
    expect(again.landforms).toEqual(result.landforms);
    expect(again.scale).toBe(result.scale);
    expect(Buffer.from(again.heights.data.buffer).equals(Buffer.from(result.heights.data.buffer))).toBe(true);
  });

  it('finds landforms near a point through the index', () => {
    const g = { ...geology, landforms: result.landforms };
    expect(landformsNear(g, 512, 512).some((l) => l.id === ('testBuilt' as never))).toBe(true);
    expect(landformsNear(g, 100, 900)).toEqual([]);
  });
});

describe('findAnchors', () => {
  it('samples the whole planet and records what it finds near the surface', () => {
    const type = PLANET_TYPES.storm;
    const base = generateHeights(5, type, grid);
    const a = findAnchors(buildGeology(5, type, base, 40), base);
    expect(a.n).toBe(32);
    expect(a.host.every((m) => m > 0)).toBe(true);
    for (const p of [...a.rareOre, ...a.gas, ...a.caves, ...a.salt]) {
      expect(p.depth).toBeGreaterThanOrEqual(2);
      expect(p.depth).toBeLessThan(40);
    }
  });

  it('makes exotic-ore anchors of the rock that holds the ore (moon glass in impact melt), not the unaltered host', () => {
    const type = PLANET_TYPES.moon;
    const base = generateHeights(1001, type, grid);
    const g = buildGeology(1001, type, base, 600);
    const a = findAnchors(g, base);
    const c = newColumn(g), info = newCellInfo();
    expect(a.rareOre.length).toBeGreaterThan(0);
    for (const p of a.rareOre) {
      prepareColumn(g, base, p.x, p.z, c);
      expect(p.material).toBe(evalCell(g, c, c.surface - p.depth, info).material);
    }
    expect(a.rareOre.some((p) => p.material === IMPACT_MELT)).toBe(true);
  });
});
