// tests/scene/planetScene.light.test.ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WORLD_LOOKS } from '../../src/render/presets';
import { LIGHT_KEY, LightTexture } from '../../src/render/lightShader';
import { patchObjectMaterial } from '../../src/render/objectPatch';
import { createWorldUniforms } from '../../src/render/terrainMaterial';

const light = () => new LightTexture({ sx: 2, sy: 2, sz: 2, ox: 0, oy: 0, oz: 0, data: new Uint8Array(16), version: 0 }).uniforms;
const shaderOf = (lib: 'standard' | 'lambert' | 'basic') => ({
  vertexShader: THREE.ShaderLib[lib].vertexShader,
  fragmentShader: THREE.ShaderLib[lib].fragmentShader,
  uniforms: {} as Record<string, THREE.IUniform>,
});

describe('object material patch', () => {
  it('patches a lit material once, reading the light grid, on a flat world too', () => {
    const l = light();
    const world = createWorldUniforms(WORLD_LOOKS.giant, l);
    expect(world.uCurve.value).toBe(0);
    const m = new THREE.MeshStandardMaterial();
    expect(patchObjectMaterial(m, world, l)).toBe(m);
    const first = m.onBeforeCompile;
    patchObjectMaterial(m, world, l);
    expect(m.onBeforeCompile).toBe(first);
    expect(m.customProgramCacheKey().endsWith(LIGHT_KEY)).toBe(true);
    expect(m.customProgramCacheKey()).toBe(`obj${LIGHT_KEY}`);
    expect(m.userData.lit).toBe(true);
    const sh = shaderOf('standard');
    m.onBeforeCompile(sh as never, undefined as never);
    expect(sh.uniforms.uLight).toBe(l.uLight);
    expect(sh.fragmentShader).toContain('litDay');
    expect(sh.vertexShader).toContain('#include <project_vertex>');
  });

  it('curves a lit material on a curved world, with the light read before the curve', () => {
    const l = light();
    const world = createWorldUniforms(WORLD_LOOKS.asteroid, l);
    const m = patchObjectMaterial(new THREE.MeshLambertMaterial(), world, l);
    expect(m.customProgramCacheKey()).toBe(`obj-curve${LIGHT_KEY}`);
    const sh = shaderOf('lambert');
    m.onBeforeCompile(sh as never, undefined as never);
    expect(sh.uniforms.uEye).toBe(world.uEye);
    expect(sh.uniforms.uLightOn).toBe(l.uLightOn);
    expect(sh.vertexShader).not.toContain('#include <project_vertex>');
    expect(sh.vertexShader.indexOf('vLitPos =')).toBeLessThan(sh.vertexShader.indexOf('viewMatrix * wp'));
  });

  it('leaves an unlit material alone on a flat world, and only curves it on a curved one', () => {
    const l = light();
    const flat = createWorldUniforms(WORLD_LOOKS.giant, l);
    const basic = new THREE.MeshBasicMaterial();
    const before = basic.onBeforeCompile;
    patchObjectMaterial(basic, flat, l);
    expect(basic.onBeforeCompile).toBe(before);
    expect(basic.userData.lit).toBeUndefined();

    const curved = createWorldUniforms(WORLD_LOOKS.asteroid, l);
    const b2 = patchObjectMaterial(new THREE.MeshBasicMaterial(), curved, l);
    expect(b2.customProgramCacheKey()).toBe('obj-curve');
    expect(b2.userData.lit).toBeUndefined();
    const sh = shaderOf('basic');
    b2.onBeforeCompile(sh as never, undefined as never);
    expect(sh.fragmentShader).not.toContain('litDay');
    expect(sh.uniforms.uLight).toBeUndefined();
  });

  it('shares one program key among owners: it depends only on lit and curved', () => {
    const l = light();
    const world = createWorldUniforms(WORLD_LOOKS.asteroid, l);
    const a = patchObjectMaterial(new THREE.MeshStandardMaterial(), world, l);
    const b = patchObjectMaterial(new THREE.MeshLambertMaterial(), world, l);
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
  });

  it('keeps the cabin out of the light grid: curve only, and left out of the unlit list', () => {
    const l = light();
    const curved = createWorldUniforms(WORLD_LOOKS.asteroid, l);
    const m = patchObjectMaterial(new THREE.MeshStandardMaterial(), curved, l, { light: false });
    expect(m.customProgramCacheKey()).toBe('obj-curve');
    expect(m.userData.lit).toBeUndefined();
    expect(m.userData.noLight).toBe(true);
    const sh = shaderOf('standard');
    m.onBeforeCompile(sh as never, undefined as never);
    expect(sh.uniforms.uLight).toBeUndefined();
    expect(sh.fragmentShader).not.toContain('litDay');
    expect(sh.vertexShader).not.toContain('#include <project_vertex>');

    const flat = createWorldUniforms(WORLD_LOOKS.giant, l);
    const f = new THREE.MeshStandardMaterial(), before = f.onBeforeCompile;
    patchObjectMaterial(f, flat, l, { light: false });
    expect(f.onBeforeCompile).toBe(before);
    expect(f.userData.noLight).toBe(true);
  });
});
