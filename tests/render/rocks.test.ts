// tests/render/rocks.test.ts
import { describe, expect, it } from 'vitest';
import { BASALT, REGOLITH, SAND } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';
import { buildRockMeshes, chaosStrength, createRockKit, densityAt, rimStrength, ROCK_STRIDE, scatterRocks } from '../../src/render/rocks';
import type { Landform } from '../../src/landforms/types';

const flat = (material = REGOLITH, height = 10) => () => ({ material, slope: 0, height });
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
      // Centre is at most 0.35 × H = 0.175 d above the ground (buried 15% at least).
      expect(r[i + 1]).toBeLessThanOrEqual(10 + 0.175 * r[i + 3]);
      expect(r[i + 3]).toBeLessThanOrEqual(14);
    }
  });
  it('buries each rock 15 to 45% of its nominal height H = d / 2', () => {
    const r = scatterRocks(9, 0, 0, 200, WORLD_LOOKS.storm.rocks, flat(REGOLITH, 0), []);
    expect(r.length).toBeGreaterThan(0);
    for (let i = 0; i < r.length; i += ROCK_STRIDE) {
      const H = 0.5 * r[i + 3];
      const y = r[i + 1];
      expect(y / H).toBeGreaterThanOrEqual(0.05 - 1e-6);
      expect(y / H).toBeLessThanOrEqual(0.35 + 1e-6);
      expect((H * 0.5 - y) / H).toBeGreaterThanOrEqual(0.15 - 1e-6);
      expect((H * 0.5 - y) / H).toBeLessThanOrEqual(0.45 + 1e-6);
    }
  });
  it('gives every rock a shade in 0.75 to 1.25 and an integer shape from 0 to 3', () => {
    const r = scatterRocks(4, 0, 0, 200, WORLD_LOOKS.giant.rocks, flat(), []);
    for (let i = 0; i < r.length; i += ROCK_STRIDE) {
      expect(r[i + 6]).toBeGreaterThanOrEqual(0.75);
      expect(r[i + 6]).toBeLessThanOrEqual(1.25);
      expect(Number.isInteger(r[i + 7])).toBe(true);
      expect(r[i + 7]).toBeGreaterThanOrEqual(0);
      expect(r[i + 7]).toBeLessThanOrEqual(3);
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
  it('builds eight rock shapes and instanced meshes for them from one kit', () => {
    const kit = createRockKit(1, WORLD_LOOKS.giant.rocks, createWorldUniforms(WORLD_LOOKS.giant));
    expect(kit.geos).toHaveLength(8);
    const r = scatterRocks(5, 0, 0, 100, WORLD_LOOKS.giant.rocks, flat(), []);
    const meshes = buildRockMeshes(r, kit);
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(r.length / ROCK_STRIDE);
    expect(meshes.every((m) => m.castShadow && m.receiveShadow)).toBe(true);
    expect(meshes.every((m) => m.material === kit.material)).toBe(true);
    kit.dispose();
  });
  it('uses the detail-0 shapes for rocks under 1 m', () => {
    const kit = createRockKit(2, WORLD_LOOKS.asteroid.rocks, createWorldUniforms(WORLD_LOOKS.asteroid));
    const r = scatterRocks(7, 0, 0, 100, WORLD_LOOKS.asteroid.rocks, flat(), []);
    const meshes = buildRockMeshes(r, kit);
    const small = kit.geos.slice(4);
    const large = kit.geos.slice(0, 4);
    for (const m of meshes) expect(small.includes(m.geometry) || large.includes(m.geometry)).toBe(true);
    let smallCount = 0;
    for (const m of meshes) if (small.includes(m.geometry)) smallCount += m.count;
    let expectedSmall = 0;
    for (let i = 3; i < r.length; i += ROCK_STRIDE) if (r[i] < 1) expectedSmall++;
    expect(smallCount).toBe(expectedSmall);
    expect(smallCount).toBeGreaterThan(0);
    kit.dispose();
  });
  it('shares the shadow depth material on curved worlds only', () => {
    const curved = createRockKit(3, WORLD_LOOKS.asteroid.rocks, createWorldUniforms(WORLD_LOOKS.asteroid));
    expect(curved.depth).not.toBeNull();
    const cr = scatterRocks(8, 0, 0, 100, WORLD_LOOKS.asteroid.rocks, flat(), []);
    expect(buildRockMeshes(cr, curved).every((m) => m.customDepthMaterial === curved.depth)).toBe(true);
    curved.dispose();

    const flatKit = createRockKit(3, WORLD_LOOKS.giant.rocks, createWorldUniforms(WORLD_LOOKS.giant));
    expect(flatKit.depth).toBeNull();
    const fr = scatterRocks(8, 0, 0, 100, WORLD_LOOKS.giant.rocks, flat(), []);
    expect(buildRockMeshes(fr, flatKit).every((m) => m.customDepthMaterial === undefined)).toBe(true);
    flatKit.dispose();
  });
});
