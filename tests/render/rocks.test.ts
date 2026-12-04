// tests/render/rocks.test.ts
import { describe, expect, it } from 'vitest';
import { BASALT, REGOLITH, SAND } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';
import { buildRockMeshes, chaosStrength, densityAt, rimStrength, rockGeometries, ROCK_STRIDE, scatterRocks } from '../../src/render/rocks';
import type { Landform } from '../../src/landforms/types';

const flat = (material = REGOLITH) => () => ({ material, slope: 0, height: 10 });
const count1m = (r: Float32Array) => { let n = 0; for (let i = 3; i < r.length; i += ROCK_STRIDE) if (r[i] >= 1) n++; return n; };

describe('rocks', () => {
  it('scatters the same rocks for the same seed and chunk', () => {
    const a = scatterRocks(5, 0, 0, 200, WORLD_LOOKS.giant.rocks, flat(), []);
    const b = scatterRocks(5, 0, 0, 200, WORLD_LOOKS.giant.rocks, flat(), []);
    expect(a).toEqual(b);
    expect(scatterRocks(6, 0, 0, 200, WORLD_LOOKS.giant.rocks, flat(), [])).not.toEqual(a);
  });
  it('places plains rocks of 1 m and more within 20% of the table', () => {
    // Storm world: 22 per hectare; 400 m × 400 m is 16 ha → 352.
    const r = scatterRocks(11, 0, 0, 400, WORLD_LOOKS.storm.rocks, flat(), []);
    expect(count1m(r)).toBeGreaterThan(352 * 0.8);
    expect(count1m(r)).toBeLessThan(352 * 1.2);
  });
  it('draws fewer small rocks with a larger minimum size but keeps the 1 m count', () => {
    const small = scatterRocks(11, 0, 0, 400, WORLD_LOOKS.storm.rocks, flat(), [], 0.25);
    const big = scatterRocks(11, 0, 0, 400, WORLD_LOOKS.storm.rocks, flat(), [], 0.5);
    expect(big.length).toBeLessThan(small.length / 3);
    expect(count1m(big)).toBeGreaterThan(352 * 0.8);
    expect(count1m(big)).toBeLessThan(352 * 1.2);
    for (let i = 3; i < big.length; i += ROCK_STRIDE) expect(big[i]).toBeGreaterThanOrEqual(0.5);
  });
  it('keeps rocks inside the chunk, sunk into the ground, and within the size cap', () => {
    const r = scatterRocks(3, 100, 300, 200, WORLD_LOOKS.asteroid.rocks, flat(), []);
    for (let i = 0; i < r.length; i += ROCK_STRIDE) {
      expect(r[i]).toBeGreaterThanOrEqual(100); expect(r[i]).toBeLessThan(300);
      expect(r[i + 2]).toBeGreaterThanOrEqual(300); expect(r[i + 2]).toBeLessThan(500);
      expect(r[i + 1]).toBeLessThan(10);
      expect(r[i + 3]).toBeLessThanOrEqual(14);
    }
  });
  it('follows material, slope, craters and chaos', () => {
    const st = WORLD_LOOKS.giant.rocks;
    expect(densityAt(st, { material: BASALT, slope: 0, height: 0 }, 0, 0)).toBe(25 + 70);
    expect(densityAt(WORLD_LOOKS.storm.rocks, { material: SAND, slope: 0, height: 0 }, 0, 0)).toBeCloseTo(22 * 0.03);
    expect(densityAt(st, { material: REGOLITH, slope: 25, height: 0 }, 0, 0)).toBeGreaterThan(25);
    const crater: Landform = { id: 'glassCrater', x: 0, z: 0, radius: 200, size: 20, angle: 0, seed: 1, data: [100, 5, 8] };
    expect(rimStrength([crater], 105, 0)).toBeCloseTo(1, 1);
    expect(rimStrength([crater], 0, 0)).toBeLessThan(0.01);
    const chaos: Landform = { id: 'chaos', x: 0, z: 0, radius: 100, size: 10, angle: 0, seed: 1, data: [] };
    expect(chaosStrength([chaos], 10, 0)).toBe(1);
    expect(chaosStrength([chaos], 120, 0)).toBe(0);
  });
  it('builds four rock shapes and instanced meshes for them', () => {
    const geos = rockGeometries(1, false);
    expect(geos).toHaveLength(4);
    const r = scatterRocks(5, 0, 0, 100, WORLD_LOOKS.giant.rocks, flat(), []);
    const meshes = buildRockMeshes(r, geos, WORLD_LOOKS.giant.rocks, createWorldUniforms(WORLD_LOOKS.giant));
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(r.length / ROCK_STRIDE);
    expect(meshes.every((m) => m.castShadow && m.receiveShadow)).toBe(true);
  });
});
