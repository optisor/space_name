import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SpaceView } from '../../src/render/spaceView';

const lines = (v: SpaceView) => v.group.children[0] as THREE.LineSegments;
const finite = (v: SpaceView) => [...(lines(v).geometry.getAttribute('position').array as Float32Array)].every(Number.isFinite);

describe('the view of space weather (day and night design, 9)', () => {
  it('draws a shooting star and a falling meteor for a while, then nothing, never at a bad point', () => {
    const v = new SpaceView(false), cam = new THREE.Vector3(3000, 20, 2000);
    const step = (dt: number) => v.update(dt, [], 0, [], 1, () => 0, 800);
    step(1 / 60);
    expect(lines(v).visible).toBe(false);
    expect(finite(v)).toBe(true);
    v.shoot(cam, 1);
    v.fall({ x: 3100, y: 5, z: 2000 }, 1.2);
    step(1 / 60);
    expect(lines(v).visible).toBe(true);
    expect(finite(v)).toBe(true);
    for (let i = 0; i < 90; i++) step(1 / 60);
    expect(lines(v).visible).toBe(false);
    expect(finite(v)).toBe(true);
  });
  it('drapes frost on the ground round a vent, facing up, and shows only the geysers blowing', () => {
    const v = new SpaceView(true), g = (x: number, z: number) => 5 + 0.1 * x + 0.05 * z;
    v.update(1 / 60, [{ x: 10, y: 6, z: 0, strength: 1 }, { x: 50, y: 6, z: 0, strength: 0 }], 2, [{ id: 'a', x: 10, y: 6, z: 0, white: 1 }], 1, g, 800);
    const shown = v.group.children.filter((o) => o.visible);
    expect(shown.filter((o) => o instanceof THREE.Points)).toHaveLength(1);
    const m = shown.find((o) => o instanceof THREE.Mesh) as THREE.Mesh, p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      expect(m.position.y + p.getY(i)).toBeCloseTo(g(m.position.x + p.getX(i), m.position.z + p.getZ(i)) + 0.04, 4);
      expect(n.getY(i)).toBeGreaterThan(0.9);
    }
  });
});
