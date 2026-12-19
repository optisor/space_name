import * as THREE from 'three';
// tests/render/rocks.test.ts
import { describe, expect, it } from 'vitest';
import { BASALT, REGOLITH, SAND, TALUS } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';
import { LIGHT_KEY, LightTexture } from '../../src/render/lightShader';
import { chaosStrength, createRockKit, densityAt, rimStrength } from '../../src/render/rocks';
import type { Landform } from '../../src/landforms/types';

describe('rocks', () => {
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
  it('builds eight rock shapes from one kit', () => {
    const kit = createRockKit(1, WORLD_LOOKS.giant.rocks, createWorldUniforms(WORLD_LOOKS.giant));
    expect(kit.geos).toHaveLength(8);
    kit.dispose();
  });
  it('shares the shadow depth material on curved worlds only', () => {
    const curved = createRockKit(3, WORLD_LOOKS.asteroid.rocks, createWorldUniforms(WORLD_LOOKS.asteroid));
    expect(curved.depth).not.toBeNull();
    curved.dispose();
    const flatKit = createRockKit(3, WORLD_LOOKS.giant.rocks, createWorldUniforms(WORLD_LOOKS.giant));
    expect(flatKit.depth).toBeNull();
    flatKit.dispose();
  });
  it('reads the light grid the world carries', () => {
    const light = new LightTexture({ sx: 1, sy: 1, sz: 1, ox: 0, oy: 0, oz: 0, data: new Uint8Array(2), version: 0 }).uniforms;
    const kit = createRockKit(1, WORLD_LOOKS.giant.rocks, createWorldUniforms(WORLD_LOOKS.giant, light));
    const sh = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
    kit.material.onBeforeCompile(sh as never, undefined as never);
    expect(sh.uniforms.uLight).toBe(light.uLight);
    expect(sh.fragmentShader).toContain('litDay');
    expect(kit.material.userData.lit).toBe(true);
    expect(kit.material.customProgramCacheKey().endsWith(LIGHT_KEY)).toBe(true);
    kit.dispose();
  });
});

describe('boulder fields', () => {
  const fresh: Landform = { id: 'crater', x: 0, z: 0, radius: 120, size: 24, angle: 0, seed: 1, data: [60, 4.8, 0] };

  it('crowd fresh crater rims, thin out over the ejecta and fade with age', () => {
    expect(rimStrength([fresh], 60, 0)).toBeCloseTo(1, 6);
    expect(rimStrength([fresh], 90, 0)).toBeCloseTo(1.5 ** -3, 6);
    expect(rimStrength([fresh], 0, 0)).toBeCloseTo(0.3, 6);
    expect(rimStrength([fresh], 125, 0)).toBe(0);
    expect(rimStrength([{ ...fresh, data: [60, 2.4, 0.5] }], 60, 0)).toBeCloseTo(0.125, 6);
    expect(rimStrength([{ ...fresh, radius: 20, data: [10, 0.8, 0] }], 10, 0)).toBe(0);
  });

  it('keep the old rule for crater records without an age', () => {
    expect(rimStrength([{ ...fresh, data: [60, 4.8] }], 63, 0)).toBeCloseTo(0.6, 1);
  });

  it('cover talus, even where it is flat', () => {
    const st = WORLD_LOOKS.moon.rocks;
    expect(densityAt(st, { material: TALUS, slope: 0, height: 0 }, 0, 0)).toBe(st.plain + st.scree);
    expect(densityAt(st, { material: TALUS, slope: 35, height: 0 }, 0, 0)).toBe(st.plain + st.scree);
    expect(densityAt(st, { material: REGOLITH, slope: 0, height: 0 }, 0, 0)).toBe(st.plain);
  });

  it('keep full rim strength on glassed craters whatever the age', () => {
    const g: Landform = { ...fresh, id: 'glassCrater', data: [60, 4.8, 0.9] };
    expect(rimStrength([g], 63, 0)).toBeCloseTo(Math.exp(-(((1.05 - 1.05) / 0.35) ** 2)) * Math.exp(-(((63 / 60 - 1.05) / 0.35) ** 2)), 6);
    expect(rimStrength([g], 63, 0)).toBeGreaterThan(0.99);
  });

  it('fade the ejecta out between 1.7 and 2 radii', () => {
    const at = (d: number) => rimStrength([fresh], 60 * d, 0);
    expect(at(1.85)).toBeLessThan(at(1.7));
    expect(at(1.85)).toBeGreaterThan(at(2));
    expect(at(1.85)).toBeGreaterThan(0);
    expect(at(2)).toBeCloseTo(0, 6);
  });
});
