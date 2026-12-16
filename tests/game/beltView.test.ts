import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type Dir } from '../../src/game/base';
import { BeltView, buildBeltMetre } from '../../src/game/beltView';
import { ModelMaterials } from '../../src/game/itemModels';

function view(capacity?: number) {
  const added: THREE.Object3D[] = [], mats = new ModelMaterials();
  const v = new BeltView((o) => void added.push(o), (o) => {
    const i = added.indexOf(o);
    if (i >= 0) added.splice(i, 1);
  }, mats, capacity);
  return { v, added, mats };
}
const lay = (base: Base, cells: [number, number, number, Dir][]) => {
  for (const [x, y, z, dir] of cells) base.addBelt({ x, y, z, dir, fromKit: true });
};
const at = (mesh: THREE.InstancedMesh, i: number): THREE.Vector3 => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixPosition(m);
};

describe('the belt view (conveyor belts, 4)', () => {
  it('is three instanced meshes of shared standard materials, in the scene with no belts and drawing one unseen instance until warmed', () => {
    const { v, added, mats } = view();
    expect(added).toHaveLength(3);
    expect(added.every((o) => o instanceof THREE.InstancedMesh)).toBe(true);
    expect(v.meshes.every((m) => m.material instanceof THREE.MeshStandardMaterial)).toBe(true);
    expect(mats.size()).toBe(3);
    v.sync(new Base());
    expect(v.meshes.map((m) => m.count)).toEqual([1, 1, 1]);
    v.warmed();
    expect(v.meshes.map((m) => m.count)).toEqual([0, 0, 0]);
  });

  it('draws a flat metre as one piece and a metre whose next is a block up or down as a ramp of two', () => {
    const { v } = view(), base = new Base();
    v.warmed();
    // A run along +x: flat, up a block, flat, down a block, an end.
    lay(base, [[0, 0, 0, 1], [1, 0, 0, 1], [2, 1, 0, 1], [3, 1, 0, 1], [4, 0, 0, 1]]);
    v.sync(base);
    expect(v.rampCount).toBe(2);
    const [frame, top] = v.meshes;
    expect([frame.count, top.count]).toEqual([7, 7]);
    // The first metre's piece is its whole cell at the top's height.
    const near = (v: THREE.Vector3, x: number, y: number, z: number) => [v.x - x, v.y - y, v.z - z].forEach((d) => expect(Math.abs(d)).toBeLessThan(1e-6));
    near(at(frame, 0), 0.5, T.belts.height, 0.5);
    // The ramp's slope runs from its middle to the next metre's, half way up.
    near(at(frame, 2), 2, 0.5 + T.belts.height, 0.5);
  });

  it('lays out again only when the base changes', () => {
    const { v } = view(), base = new Base();
    v.warmed();
    lay(base, [[0, 0, 0, 0]]);
    v.sync(base);
    expect(v.meshes[0].count).toBe(1);
    lay(base, [[0, 0, 1, 0]]);
    v.update(base, 0);
    expect(v.meshes[0].count).toBe(2);
  });

  it('grows past its capacity by making the meshes again with the same materials', () => {
    const { v, added } = view(4), base = new Base(), old = [...v.meshes];
    v.warmed();
    for (let i = 0; i < 10; i++) lay(base, [[i, 0, 0, 1]]);
    v.sync(base);
    expect(v.capacity).toBeGreaterThanOrEqual(10);
    expect(added).toHaveLength(3);
    expect(added.some((o) => old.includes(o as THREE.InstancedMesh))).toBe(false);
    expect(v.meshes.map((m) => m.material)).toEqual(old.map((m) => m.material));
    expect(v.meshes.map((m) => m.geometry)).toEqual(old.map((m) => m.geometry));
    expect(v.meshes[0].count).toBe(10);
  });

  it('steps the chevrons forward along the run with the time', () => {
    const { v } = view(), base = new Base();
    v.warmed();
    lay(base, [[0, 0, 0, 1], [1, 0, 0, 1]]);
    v.update(base, 0);
    const marks = v.meshes[2];
    expect(marks.count).toBe(4);
    const a = at(marks, 0).x;
    v.update(base, 0.1);
    expect(at(marks, 0).x - a).toBeCloseTo(0.1 * T.belts.speed, 6);
  });

  it('builds one metre of plain meshes for the ghost and the strip', () => {
    const mats = new ModelMaterials(), g = buildBeltMetre(mats);
    const meshes: THREE.Mesh[] = [];
    g.traverse((c) => {
      if (c instanceof THREE.Mesh) meshes.push(c);
    });
    expect(meshes.length).toBe(4);
    const box = new THREE.Box3().setFromObject(g);
    expect(box.max.y).toBeCloseTo(T.belts.height + 0.008, 2);
    expect(box.min.y).toBeCloseTo(0, 6);
  });
});
