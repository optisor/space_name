// tests/render/terrainMaterial.test.ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { REGOLITH, SAND } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createCurveDepthMaterial, createTerrainMaterial, createWorldUniforms, curveVertex, injectTerrain } from '../../src/render/terrainMaterial';

const shaderOf = () => ({
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  uniforms: {} as Record<string, THREE.IUniform>,
});

describe('terrain material', () => {
  it('injects into the standard shader at every point', () => {
    const sh = shaderOf();
    injectTerrain(sh, { uSlotCol: { value: [] } });
    expect(sh.vertexShader).toContain('attribute vec4 aW0');
    expect(sh.vertexShader).toContain('uCurve');
    expect(sh.fragmentShader).toContain('uSlotCol[8]');
    expect(sh.fragmentShader).toContain('diffuseColor.rgb = col');
    expect(sh.fragmentShader).toContain('normal = normalize(abs(det) * normal');
    expect(sh.uniforms.uSlotCol).toBeDefined();
    expect(sh.vertexShader.split('uniform vec3 uEye').length - 1).toBe(1);
  });
  it('throws when Three changes a chunk it relies on', () => {
    expect(() => injectTerrain({ vertexShader: 'void main(){}', fragmentShader: 'void main(){}', uniforms: {} }, {})).toThrow(/injection point/);
  });
  it('builds per-chunk materials that share one program and the world uniforms', () => {
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    const a = createTerrainMaterial(world, [REGOLITH, SAND], 'storm');
    const b = createTerrainMaterial(world, [SAND], 'storm');
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    const sa = shaderOf(), sb = shaderOf();
    a.onBeforeCompile(sa as never, undefined as never);
    b.onBeforeCompile(sb as never, undefined as never);
    expect(sa.uniforms.uTiny).toBe(sb.uniforms.uTiny);
    expect(sa.uniforms.uEye).toBe(world.uEye);
    expect(sa.uniforms.uSlotCol).not.toBe(sb.uniforms.uSlotCol);
    expect((sa.uniforms.uSlotPat.value as number[]).length).toBe(8);
  });
  it('sets the world uniforms from the planet look', () => {
    const w = createWorldUniforms(WORLD_LOOKS.asteroid);
    expect(w.uTiny.value).toBe(1.2);
    expect(w.uCurve.value).toBe(900);
  });
  it('curveVertex moves projection into the instance-aware drop and declares uEye once', () => {
    const out = curveVertex(THREE.ShaderLib.standard.vertexShader);
    expect(out).not.toContain('#include <project_vertex>');
    expect(out).toContain('instanceMatrix * mvPosition');
    expect(out.split('uniform vec3 uEye').length - 1).toBe(1);
    expect(out.split('uniform float uCurve').length - 1).toBe(1);
  });
  it('curveVertex drops in world space and keeps instancing', () => {
    const out = curveVertex(THREE.ShaderLib.standard.vertexShader);
    expect(out).toContain('viewMatrix * wp');
    expect(out).toContain('instanceMatrix');
  });
  it('curveVertex also works on the depth shader used for shadows', () => {
    const out = curveVertex(THREE.ShaderLib.depth.vertexShader);
    expect(out).toContain('instanceMatrix * mvPosition');
  });
  it('curved depth material assigns the world uniforms and its own cache key', () => {
    const world = createWorldUniforms(WORLD_LOOKS.asteroid);
    const mat = createCurveDepthMaterial(world);
    const sh = { vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: '', uniforms: {} as Record<string, THREE.IUniform> };
    mat.onBeforeCompile(sh as never, undefined as never);
    expect(sh.uniforms.uEye).toBe(world.uEye);
    expect(sh.uniforms.uCurve).toBe(world.uCurve);
    expect(mat.customProgramCacheKey()).toBe('curve-depth-1');
  });
});
