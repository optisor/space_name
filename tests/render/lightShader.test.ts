import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LightGrid } from '../../src/voxel/light';
import { injectLight, isLit, LightTexture } from '../../src/render/lightShader';

const CFG = { dayFall: 1 / 12, window: { x: 8, y: 8, z: 8, below: 4 }, recentre: { side: 2, up: 2 }, lampColor: 0xffd9a0, normalOffset: 0.5, lampReach: 6 };
const grid = () => { const g = new LightGrid({ open: () => true, ground: () => 0 }, CFG); g.reset(0, 0, 0); return g; };
const shaderOf = (lib: { vertexShader: string; fragmentShader: string }) => ({ uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader });

describe('LightTexture', () => {
  it('shows the grid as a two-channel 3D texture placed at its origin', () => {
    const g = grid(), t = new LightTexture(g);
    const tex = t.uniforms.uLight.value;
    expect(tex).toBeInstanceOf(THREE.Data3DTexture);
    expect(tex.format).toBe(THREE.RGFormat);
    expect([tex.image.width, tex.image.height, tex.image.depth]).toEqual([8, 8, 8]);
    expect(t.uniforms.uLightOrigin.value.toArray()).toEqual([g.ox, g.oy, g.oz]);
    expect(t.uniforms.uLightSize.value.toArray()).toEqual([8, 8, 8]);
  });

  it('uploads again only when the grid changed, and follows its origin', () => {
    const g = grid(), t = new LightTexture(g);
    const tex = t.uniforms.uLight.value;
    const v0 = tex.version;
    t.update(g);
    expect(tex.version).toBe(v0);
    g.changed(0, -1, 0, 0, -1, 0);
    g.follow(10, 0, 0);
    t.update(g);
    expect(tex.version).toBeGreaterThan(v0);
    expect(t.uniforms.uLightOrigin.value.x).toBe(g.ox);
  });

  it('turns the light reading off and on', () => {
    const t = new LightTexture(grid());
    t.setOn(false);
    expect(t.uniforms.uLightOn.value).toBe(0);
    t.setOn(true);
    expect(t.uniforms.uLightOn.value).toBe(1);
  });
});

describe('injectLight', () => {
  for (const [name, lib] of [['standard', THREE.ShaderLib.standard], ['lambert', THREE.ShaderLib.lambert], ['phong', THREE.ShaderLib.phong]] as const) {
    it(`patches a ${name} shader: daylight scales sun, ambient and sky light; lamp light adds`, () => {
      const s = shaderOf(lib), t = new LightTexture(grid());
      injectLight(s, t.uniforms);
      expect(s.uniforms.uLight).toBe(t.uniforms.uLight);
      expect(s.vertexShader).toContain('vLitPos =');
      expect(s.fragmentShader).not.toContain('#include <lights_fragment_begin>');
      expect(s.fragmentShader).toContain('directLight.color *= litDay;');
      expect(s.fragmentShader).toContain('getAmbientLightIrradiance( ambientLightColor ) * litDay;');
      expect(s.fragmentShader).toContain('irradiance += litDay * getHemisphereLightIrradiance(');
      expect(s.fragmentShader).toContain('litLamp * material.diffuseColor');
      expect(s.fragmentShader).toContain('texture( uLight,');
    });
  }

  it('fails loudly when a shader has nothing to patch', () => {
    expect(() => injectLight({ uniforms: {}, vertexShader: 'void main(){}', fragmentShader: 'void main(){}' }, new LightTexture(grid()).uniforms)).toThrow();
  });

  it('knows which materials are lit', () => {
    expect(isLit(new THREE.MeshStandardMaterial())).toBe(true);
    expect(isLit(new THREE.MeshLambertMaterial())).toBe(true);
    expect(isLit(new THREE.MeshPhongMaterial())).toBe(true);
    expect(isLit(new THREE.MeshBasicMaterial())).toBe(false);
    expect(isLit(new THREE.LineBasicMaterial())).toBe(false);
  });
});
