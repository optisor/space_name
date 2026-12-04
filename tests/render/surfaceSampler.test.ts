import { describe, expect, it } from 'vitest';
import { generatePlanet } from '../../src/planetgen/generate';
import { AIR, BASALT, material, REGOLITH, SANDSTONE, SHALE, TALUS, VOID, WATER } from '../../src/geology/materials';
import type { VolumeGrid } from '../../src/geology/model';
import { SurfaceSampler, type ColumnSource, type SurfaceSample } from '../../src/render/surfaceSampler';

// A 2 × 2 column grid of 4 m cells from y = 40 down to y = 0 (10 cells).
const grid: VolumeGrid = { cell: 4, nx: 2, nz: 2, ny: 10, yTop: 40, yBottom: 0, tile: 2, tilesX: 1, tilesZ: 1 };
function source(cols: Record<string, number[]>, loaded = true): ColumnSource & { calls: number } {
  return {
    grid, calls: 0,
    column(ci, ck, out) {
      this.calls++;
      if (!loaded) return false;
      const mats = cols[`${ci},${ck}`] ?? [];
      out.fill(0);
      mats.forEach((m, j) => (out[j * 3] = m));
      return true;
    },
  };
}
const s = (): SurfaceSample => ({ material: -1, under: -1 });

describe('SurfaceSampler', () => {
  it('tints talus by the rock under it, like regolith', () => {
    const talus = { '0,0': [AIR, AIR, TALUS, TALUS, SANDSTONE, SHALE, SHALE, SHALE, SHALE, SHALE] };
    expect(new SurfaceSampler(source(talus)).sample(2, 31.9, 2, s())).toEqual({ material: TALUS, under: SANDSTONE });
  });
  // Column 0,0: air, air, regolith, sandstone, sandstone, shale...
  const cols = {
    '0,0': [AIR, AIR, REGOLITH, SANDSTONE, SANDSTONE, SHALE, SHALE, SHALE, SHALE, SHALE],
    '1,0': [AIR, AIR, SANDSTONE, SANDSTONE, SHALE, SHALE, SHALE, SHALE, SHALE, SHALE],
    '0,1': [AIR, VOID, VOID, WATER, BASALT, BASALT, BASALT, BASALT, BASALT, BASALT],
    '1,1': [AIR, AIR, SHALE, SHALE, SHALE, SHALE, SHALE, SHALE, SHALE, SHALE],
  };
  it('tints regolith by the first solid rock below it', () => {
    const r = new SurfaceSampler(source(cols)).sample(2, 31.9, 2, s()); // y − 0.5 = 31.4 → cell 2
    expect(r).toEqual({ material: REGOLITH, under: SANDSTONE });
  });
  it('shows the exposed layer at its true height on a cliff', () => {
    const sm = new SurfaceSampler(source(cols));
    expect(sm.sample(6, 30, 2, s())).toEqual({ material: SANDSTONE, under: SANDSTONE }); // cell 2
    expect(sm.sample(6, 22, 2, s())).toEqual({ material: SHALE, under: SHALE }); // cell 4
  });
  it('reads the far-edge column at x = z = size instead of falling back to regolith', () => {
    expect(new SurfaceSampler(source(cols)).sample(8, 30, 8, s())).toEqual({ material: SHALE, under: SHALE });
  });
  it('steps down through caves and fluids to the first solid cell', () => {
    expect(new SurfaceSampler(source(cols)).sample(2, 34, 6, s())).toEqual({ material: BASALT, under: BASALT });
  });
  it('falls back to regolith where nothing is solid or the column is not loaded', () => {
    expect(new SurfaceSampler(source({})).sample(2, 30, 2, s())).toEqual({ material: REGOLITH, under: REGOLITH });
    expect(new SurfaceSampler(source(cols, false)).sample(2, 30, 2, s())).toEqual({ material: REGOLITH, under: REGOLITH });
  });
  it('decodes each column once while cached', () => {
    const src = source(cols), sm = new SurfaceSampler(src);
    for (let i = 0; i < 10; i++) sm.sample(1 + i * 0.1, 30, 1, s());
    expect(src.calls).toBe(1);
    sm.clear();
    sm.sample(1, 30, 1, s());
    expect(src.calls).toBe(2);
  });
  it('drops the oldest columns past its limit', () => {
    const src = source(cols), sm = new SurfaceSampler(src, 1);
    sm.sample(1, 30, 1, s());
    sm.sample(5, 30, 1, s());
    sm.sample(1, 30, 1, s());
    expect(src.calls).toBe(3);
  });
});

const planet = generatePlanet(7, 'storm', { grid: { size: 512, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' });
await planet.volume.loadAll();
const planetSampler = new SurfaceSampler(planet.volume);

describe('SurfaceSampler on a generated planet', () => {
  it('always returns a solid material at the surface', () => {
    for (let x = 4; x < 512; x += 37)
      for (let z = 4; z < 512; z += 41) {
        const r = planetSampler.sample(x, planet.heights.height(x, z), z, s());
        expect(material(r.material).solid).toBe(true);
        expect(material(r.under).solid).toBe(true);
      }
  });
});
