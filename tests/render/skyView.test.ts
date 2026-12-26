import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SkyView, SKY_DISTANCE } from '../../src/render/skyView';
import { makeSystem } from '../../src/sky/system';
import { newSkyNow, skyAt } from '../../src/sky/sky';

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
  it('pins the lit side: sun behind the disc gives uSun.z +1, sun in front gives -1', () => {
    const sys = findMoon();
    const v = new SkyView(sys, false), now = newSkyNow(sys);
    const dir = new THREE.Vector3(0.3, 0.6, 0.7).normalize();
    now.bodies.forEach((b) => b.dir = [dir.x, dir.y, dir.z]);
    const z = (sign: number) => {
      now.suns[0].dir = [dir.x * sign, dir.y * sign, dir.z * sign];
      v.update(now, new THREE.Vector3(), new THREE.Color(0), new THREE.Color(0));
      const m = v.group.children[sys.suns.length] as THREE.Mesh;
      return (m.material as THREE.ShaderMaterial).uniforms.uSun.value.z as number;
    };
    expect(z(1)).toBeCloseTo(1, 5);
    expect(z(-1)).toBeCloseTo(-1, 5);
  });
  it('widens a ringed body quad by 2.4', () => {
    const base = findMoon();
    const sys = { ...base, bodies: base.bodies.map((b, i) => (i === 0 ? { ...b, rings: true } : b)) };
    const v = new SkyView(sys, false), now = skyAt(sys, 1000);
    v.update(now, new THREE.Vector3(), new THREE.Color(0), new THREE.Color(0));
    const m = v.group.children[sys.suns.length] as THREE.Mesh;
    expect(m.scale.x).toBeCloseTo(2 * SKY_DISTANCE * Math.tan(sys.bodies[0].radius) * 2.4, 3);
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
  it('is behind all land, which reaches farther than its discs are placed', () => {
    for (const air of [true, false]) for (const m of new SkyView(findMoon(), air).materials) {
      const src = { vertexShader: m instanceof THREE.ShaderMaterial ? m.vertexShader : THREE.ShaderLib.points.vertexShader, fragmentShader: '', uniforms: {} };
      m.onBeforeCompile(src as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
      expect(src.vertexShader).toContain('gl_Position.z = gl_Position.w;');
      expect(m.depthTest).toBe(true);
    }
  });
});
