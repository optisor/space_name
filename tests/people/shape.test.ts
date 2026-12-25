import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { boneShare, coverall, reshape, SKIN_BONES, underClothes, weldNormals } from '../../src/people/shape';

const BONES = ['pelvis', 'Head', 'upperarm_l', 'foot_l', 'index_01_l'];
const PELVIS = 0, HEAD = 1, ARM = 2, FOOT = 3;
/** Geometry units per metre, not 1, so a missed conversion shows. */
const M = 2;
const FRONT = new THREE.Vector3(0, 0, 1);

/** A ball wholly on one bone; the sphere's own UV seam and poles are vertices doubled at one place. */
function ball(bone: number, r: number, x: number, y: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, 24, 16).translate(x, y, 0);
  const n = g.attributes.position.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
/** Torso, head, an arm and a foot, one ball each, in that order. */
const PARTS: [bone: number, r: number, x: number, y: number][] = [[PELVIS, 0.4, 0, 2], [HEAD, 0.25, 0, 3], [ARM, 0.2, 1, 2], [FOOT, 0.2, 0, 0.5]];
const body = (): THREE.BufferGeometry => mergeGeometries(PARTS.map((p) => ball(...p)));

const at = (g: THREE.BufferGeometry, i: number, name = 'position'): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(g.attributes[name] as THREE.BufferAttribute, i);
const all = (g: THREE.BufferGeometry): number[] => Array.from({ length: g.attributes.position.count }, (_, i) => i);
const boneOf = (g: THREE.BufferGeometry, i: number): number => g.attributes.skinIndex.getX(i);
const on = (g: THREE.BufferGeometry, bone: number): number[] => all(g).filter((i) => boneOf(g, i) === bone);
/** Sets of vertices that start at the same place. */
function doubled(g: THREE.BufferGeometry): number[][] {
  const at4 = new Map<string, number[]>();
  for (const i of all(g)) {
    const k = at(g, i).toArray().map((v) => Math.round(v * 1e4)).join();
    at4.set(k, [...(at4.get(k) ?? []), i]);
  }
  return [...at4.values()].filter((ids) => ids.length > 1);
}
function expectClosed(g: THREE.BufferGeometry, groups: number[][], name = 'position'): void {
  expect(groups.length).toBeGreaterThan(0);
  for (const ids of groups) for (const i of ids) expect(at(g, i, name).distanceTo(at(g, ids[0], name))).toBeLessThan(1e-5);
}
function volume(g: THREE.BufferGeometry, pos: (i: number) => THREE.Vector3): number {
  const idx = g.index!;
  let v = 0;
  for (let t = 0; t < idx.count; t += 3) v += pos(idx.getX(t)).dot(pos(idx.getX(t + 1)).cross(pos(idx.getX(t + 2)))) / 6;
  return Math.abs(v);
}

describe('boneShare', () => {
  it('sums the weights of the matching bones', () => {
    const g = ball(PELVIS, 1, 0, 0);
    g.attributes.skinIndex.setXYZW(0, PELVIS, HEAD, 4, ARM);
    g.attributes.skinWeight.setXYZW(0, 0.1, 0.2, 0.3, 0.4);
    const s = boneShare(g, BONES, SKIN_BONES);
    expect(s[0]).toBeCloseTo(0.5);
    expect(s[1]).toBe(0);
  });
});

describe('weldNormals', () => {
  it('gives vertices at the same place the same unit normal', () => {
    const g = body();
    weldNormals(g);
    expectClosed(g, doubled(g), 'normal');
    for (const ids of doubled(g)) expect(at(g, ids[0], 'normal').length()).toBeCloseTo(1, 5);
  });
});

describe('reshape', () => {
  it('slim pulls the arm in by 0.016 m and leaves the head', () => {
    const before = body(), g = body();
    weldNormals(before);
    reshape(g, BONES, { slim: 1, belly: 0 }, M, FRONT);
    for (const i of on(g, ARM)) {
      const moved = at(g, i).sub(at(before, i));
      expect(Math.abs(moved.length() - 0.016 * M)).toBeLessThan(1e-6);
      expect(moved.dot(at(before, i, 'normal'))).toBeLessThan(0);
    }
    for (const i of on(g, HEAD)) expect(at(g, i).distanceTo(at(before, i))).toBe(0);
    expectClosed(g, doubled(before));
  });

  it('belly pushes the front out more than the back', () => {
    const before = body(), g = body();
    reshape(g, BONES, { slim: 0, belly: 1 }, M, FRONT);
    const reach = (z: number) => {
      const i = on(before, PELVIS).reduce((a, b) => (at(before, b).z * z > at(before, a).z * z ? b : a));
      return at(g, i).distanceTo(at(before, i));
    };
    expect(reach(1)).toBeCloseTo(0.145 * M, 2);
    expect(reach(-1)).toBeCloseTo(0.035 * M, 5);
    expectClosed(g, doubled(before));
  });

  it('takes the front from the caller', () => {
    const before = body(), g = body();
    reshape(g, BONES, { slim: 0, belly: 1 }, M, new THREE.Vector3(0, 0, -1));
    const i = on(before, PELVIS).reduce((a, b) => (at(before, b).z < at(before, a).z ? b : a));
    expect(at(g, i).distanceTo(at(before, i))).toBeGreaterThan(0.1 * M);
  });
});

describe('coverall', () => {
  it('shares the skin, marks the boots and has no colours', () => {
    const g = body(), c = coverall(g, BONES, M);
    expect(c.attributes.skinIndex).toBe(g.attributes.skinIndex);
    expect(c.attributes.skinWeight).toBe(g.attributes.skinWeight);
    expect(c.attributes.color).toBeUndefined();
    for (const i of on(c, FOOT)) expect(c.attributes.boot.getX(i)).toBe(1);
    for (const i of on(c, PELVIS)) expect(c.attributes.boot.getX(i)).toBe(0);
  });

  it('leaves the body it was made from alone', () => {
    const g = body();
    coverall(g, BONES, M);
    expect(g.attributes.position.array).toEqual(body().attributes.position.array);
    expect(g.index!.count).toBe(body().index!.count);
  });

  it('has no triangle touching the head', () => {
    const g = body(), c = coverall(g, BONES, M);
    const used = Array.from(c.index!.array);
    expect(used.length).toBeGreaterThan(0);
    expect(used.every((i) => boneOf(g, i) !== HEAD)).toBe(true);
  });

  it('is looser than the body, more so on the boots, and stays closed', () => {
    const g = body(), c = coverall(g, BONES, M);
    const mean = (geo: THREE.BufferGeometry, ids: number[], x: number, y: number) => ids.reduce((s, i) => s + at(geo, i).distanceTo(new THREE.Vector3(x, y, 0)), 0) / ids.length;
    const out = (bone: number) => mean(c, on(g, bone), PARTS[bone === PELVIS ? 0 : 3][2], PARTS[bone === PELVIS ? 0 : 3][3]) - mean(g, on(g, bone), PARTS[bone === PELVIS ? 0 : 3][2], PARTS[bone === PELVIS ? 0 : 3][3]);
    expect(out(PELVIS)).toBeGreaterThan(0);
    expect(out(FOOT)).toBeGreaterThan(out(PELVIS) + 0.01 * M);
    expectClosed(c, doubled(g));
  });

  it('smooths lumps without shrinking the body by more than 3 %', () => {
    const g = ball(PELVIS, 0.4, 0, 0), P = g.attributes.position;
    for (const i of all(g)) {
      const p = at(g, i), a = Math.atan2(p.z, p.x), b = Math.asin(THREE.MathUtils.clamp(p.y / 0.4, -1, 1));
      p.multiplyScalar(1 + 0.04 * Math.sin(10 * a) * Math.sin(10 * b) * Math.cos(b));
      P.setXYZ(i, p.x, p.y, p.z);
    }
    const c = coverall(g, BONES, M);
    // Take the loosening back off to see the smoothed body.
    const smoothed = (i: number) => at(c, i).addScaledVector(at(c, i, 'normal'), -0.016 * M);
    const was = volume(g, (i) => at(g, i)), is = volume(g, smoothed);
    expect(Math.abs(is - was) / was).toBeLessThan(0.03);
    const lumps = (pos: (i: number) => THREE.Vector3) => {
      const r = all(g).map((i) => pos(i).length()), mid = r.reduce((s, v) => s + v, 0) / r.length;
      return r.reduce((s, v) => s + (v - mid) ** 2, 0);
    };
    expect(lumps(smoothed)).toBeLessThan(lumps((i) => at(g, i)) / 2);
  });
});

describe('underClothes', () => {
  it('moves cloth 0.012 m in, the head not at all, and keeps seams closed', () => {
    const before = body(), g = body();
    weldNormals(before);
    underClothes(g, BONES, M);
    for (const i of on(g, PELVIS)) {
      const moved = at(g, i).sub(at(before, i));
      expect(Math.abs(moved.length() - 0.012 * M)).toBeLessThan(1e-6);
      expect(moved.dot(at(before, i, 'normal'))).toBeLessThan(0);
    }
    for (const i of on(g, HEAD)) expect(at(g, i).distanceTo(at(before, i))).toBe(0);
    expectClosed(g, doubled(before));
    expect(g.attributes.normal.array).toEqual(body().attributes.normal.array);
  });

  it('eases off where cloth meets skin', () => {
    const before = ball(PELVIS, 0.4, 0, 0), g = ball(PELVIS, 0.4, 0, 0);
    for (const i of all(g)) {
      g.attributes.skinIndex.setXY(i, PELVIS, HEAD);
      g.attributes.skinWeight.setXY(i, 0.5, 0.5);
    }
    underClothes(g, BONES, M);
    expect(at(g, 100).distanceTo(at(before, 100))).toBeCloseTo(0.006 * M, 6);
  });
});

describe('the coverall\'s collar', () => {
  /** A torso ball whose top cap is the neck's skin (on the head bone), and an arm ball whose end is a hand. */
  function necked(): THREE.BufferGeometry {
    const torso = ball(PELVIS, 0.4, 0, 2), arm = ball(ARM, 0.2, 1, 2);
    for (let i = 0; i < torso.attributes.position.count; i++) if (torso.attributes.position.getY(i) > 2.3) torso.attributes.skinIndex.setX(i, HEAD);
    for (let i = 0; i < arm.attributes.position.count; i++) if (arm.attributes.position.getX(i) > 1.1) arm.attributes.skinIndex.setX(i, 4);
    return mergeGeometries([torso, arm]);
  }

  it('is a narrow band in the boots\' colour round the neck opening, and not at the wrist', () => {
    const g = necked(), c = coverall(g, BONES, M), boot = c.attributes.boot, used = new Set(Array.from(c.index!.array));
    // The neckline: the highest cloth on the torso.
    let top = -Infinity;
    for (const i of used) if (boneOf(g, i) === PELVIS) top = Math.max(top, at(c, i).y);
    let band = 0;
    for (const i of used) {
      const p = at(c, i);
      if (boneOf(g, i) === PELVIS && p.y > top - 0.005) expect(boot.getX(i), 'neckline').toBe(1);
      if (boot.getX(i) === 1) {
        band++;
        expect(boneOf(g, i), 'only on the torso').toBe(PELVIS);
        expect(top - p.y, 'narrow').toBeLessThan(0.05 * M);
      }
      if (boneOf(g, i) === PELVIS && p.y < top - 0.06 * M) expect(boot.getX(i)).toBe(0);
    }
    expect(band).toBeGreaterThan(10);
    // The arm's open end (at the hand) stays the cloth's colour.
    for (const i of used) if (boneOf(g, i) === ARM) expect(boot.getX(i)).toBe(0);
  });
});
