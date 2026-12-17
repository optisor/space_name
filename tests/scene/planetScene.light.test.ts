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
    expect(patchObjectMaterial(m, 'mule-MeshStandardMaterial', world, l)).toBe(m);
    const first = m.onBeforeCompile;
    patchObjectMaterial(m, 'other', world, l);
    expect(m.onBeforeCompile).toBe(first);
    expect(m.customProgramCacheKey().endsWith(LIGHT_KEY)).toBe(true);
    expect(m.customProgramCacheKey()).toBe(`mule-MeshStandardMaterial${LIGHT_KEY}`);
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
    const m = patchObjectMaterial(new THREE.MeshLambertMaterial(), 'drop', world, l);
    expect(m.customProgramCacheKey()).toBe(`drop-curve${LIGHT_KEY}`);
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
    patchObjectMaterial(basic, 'mark', flat, l);
    expect(basic.onBeforeCompile).toBe(before);
    expect(basic.userData.lit).toBeUndefined();

    const curved = createWorldUniforms(WORLD_LOOKS.asteroid, l);
    const b2 = patchObjectMaterial(new THREE.MeshBasicMaterial(), 'mark', curved, l);
    expect(b2.customProgramCacheKey()).toBe('mark-curve');
    expect(b2.userData.lit).toBeUndefined();
    const sh = shaderOf('basic');
    b2.onBeforeCompile(sh as never, undefined as never);
    expect(sh.fragmentShader).not.toContain('litDay');
    expect(sh.uniforms.uLight).toBeUndefined();
  });
});
