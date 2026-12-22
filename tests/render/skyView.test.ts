import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SkyView, SKY_DISTANCE } from '../../src/render/skyView';
import { makeSystem } from '../../src/sky/system';
import { skyAt } from '../../src/sky/sky';

const findMoon = () => { for (let s = 1; ; s++) { const sys = makeSystem(s, 'moon'); if (sys.bodies.length >= 2) return sys; } };

describe('SkyView', () => {
  it('has a disc per sun and per body, and a dome only on air worlds', () => {
    const sys = findMoon();
    const air = new SkyView(sys, true), bare = new SkyView(sys, false);
    const count = (v: SkyView) => v.group.children.length;
    expect(count(air)).toBe(1 + sys.suns.length + sys.bodies.length);
    expect(count(bare)).toBe(sys.suns.length + sys.bodies.length);
  });
  it('places each disc along its direction at the sky distance, sized by its angular radius', () => {
    const sys = findMoon();
    const v = new SkyView(sys, false), cam = new THREE.Vector3(10, 5, -3);
    const now = skyAt(sys, 1000);
    v.update(now, cam, new THREE.Color(0), new THREE.Color(0));
    const parent = v.group.children[sys.suns.length] as THREE.Mesh;
    const d = parent.position.clone().sub(cam);
    expect(d.length()).toBeCloseTo(SKY_DISTANCE, 0);
    expect(d.normalize().dot(new THREE.Vector3(...now.bodies[0].dir))).toBeGreaterThan(0.9999);
    const want = 2 * SKY_DISTANCE * Math.tan(sys.bodies[0].radius) * (sys.bodies[0].rings ? 2.4 : 1);
    expect(parent.scale.x).toBeCloseTo(want, 3);
  });
  it('hides bodies under the horizon and feeds the phase to the shader', () => {
    const sys = findMoon();
    const v = new SkyView(sys, false), now = skyAt(sys, 0);
    v.update(now, new THREE.Vector3(), new THREE.Color(0), new THREE.Color(0));
    now.bodies.forEach((b, i) => {
      const m = v.group.children[sys.suns.length + i] as THREE.Mesh;
      expect(m.visible).toBe(b.height > -0.3);
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      expect(u.uSun.value).toBeInstanceOf(THREE.Vector3);
    });
  });
  it('uses no loops in its shaders', () => {
    const v = new SkyView(findMoon(), true);
    for (const m of v.materials) {
      const s = m as THREE.ShaderMaterial;
      expect(s.fragmentShader).not.toMatch(/\bfor\s*\(/);
      expect(s.fog).toBe(false);
      expect(s.depthWrite).toBe(false);
    }
  });
});
