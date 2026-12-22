import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type Dir } from '../../src/game/base';
import { BeltView, TOP_T, buildBeltMetre, buildUpBeltMetre } from '../../src/game/beltView';
import { ModelMaterials } from '../../src/game/itemModels';

function view(capacity?: number) {
  const added: THREE.Object3D[] = [], mats = new ModelMaterials();
  const v = new BeltView((o) => void added.push(o), (o) => {
    const i = added.indexOf(o);
    if (i >= 0) added.splice(i, 1);
  }, mats, capacity);
  return { v, added, mats };
}
const lay = (base: Base, cells: ([number, number, number, Dir] | [number, number, number, Dir, number])[]) => {
  for (const [x, y, z, dir, floor] of cells) base.addBelt({ x, y, z, dir, fromKit: true, floor });
};
/** An instance's world bounds: its geometry's box through its matrix. */
const bounds = (mesh: THREE.InstancedMesh, i: number): THREE.Box3 => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.clone().applyMatrix4(m);
};
const at = (mesh: THREE.InstancedMesh, i: number): THREE.Vector3 => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixPosition(m);
};

describe('the belt view (conveyor belts, 4)', () => {
  it('is seven instanced meshes of shared standard materials, in the scene with no belts and drawing one unseen instance until warmed', () => {
    const { v, added, mats } = view();
    expect(added).toHaveLength(7);
    expect(added.every((o) => o instanceof THREE.InstancedMesh)).toBe(true);
    expect(v.meshes.every((m) => m.material instanceof THREE.MeshStandardMaterial)).toBe(true);
    expect(mats.size()).toBe(3);
    v.sync(new Base());
    expect(v.meshes.map((m) => m.count)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    v.warmed();
    expect(v.meshes.map((m) => m.count)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it('draws each metre as one piece, a step\'s slope on its lower metre, and runs the chevrons up the slope evenly', () => {
    const { v } = view(), base = new Base(), H = T.belts.height;
    v.warmed();
    // A run along +x: flat, up a block (the slope on metre 1), flat, down a block (the slope on metre 4, the lower), an end.
    lay(base, [[0, 0, 0, 1], [1, 0, 0, 1], [2, 1, 0, 1], [3, 1, 0, 1], [4, 0, 0, 1]]);
    v.sync(base);
    expect(v.rampCount).toBe(2);
    const [frame, top, marks, wedge] = v.meshes;
    expect([frame.count, top.count, wedge.count]).toEqual([5, 5, 2]);
    const near = (p: THREE.Vector3, x: number, y: number, z: number) => [p.x - x, p.y - y, p.z - z].forEach((d) => expect(Math.abs(d)).toBeLessThan(1e-6));
    // The first metre's top is its whole cell at the top's height; a ramp's middle is half way up its own cell.
    near(at(top, 0), 0.5, H, 0.5);
    near(at(top, 1), 1.5, 0.5 + H, 0.5);
    near(at(top, 2), 2.5, 1 + H, 0.5);
    near(at(top, 4), 4.5, 0.5 + H, 0.5);
    // Each frame stands on its metre's floor.
    expect([0, 1, 2, 3, 4].map((i) => at(frame, i).y)).toEqual([0, 0, 1, 1, 0]);
    // Two chevrons a metre, half a metre apart along the ground, each on its metre's top (up the slope on metre 1).
    for (const time of [0, 0.13, 0.37]) {
      v.update(base, time);
      expect(marks.count).toBe(10);
      const xs: number[] = [];
      for (let i = 0; i < marks.count; i++) {
        const p = at(marks, i), lift = 0.002, x = p.x;
        const surface = x < 1 ? H : x < 2 ? H + (x - 1) : x < 4 ? 1 + H : x < 5 ? 1 + H - (x - 4) : H;
        expect(p.y - lift).toBeCloseTo(surface, 6);
        xs.push(x);
      }
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(0.5, 6);
    }
  });

  it('draws a sloped top on partial ground and a frame from the floor up under it', () => {
    const { v } = view(), base = new Base(), H = T.belts.height;
    v.warmed();
    // A on floor 0.3 steps up to B on floor 0 a block higher: A's top runs from 0.3 to 1, B's is flat at 1, its own floor.
    lay(base, [[0, 0, 0, 1, 0.3], [1, 1, 0, 1, 0]]);
    v.sync(base);
    const [frame, top, , wedge] = v.meshes;
    expect([frame.count, top.count, wedge.count, v.rampCount]).toEqual([2, 2, 1, 1]);
    const f = bounds(frame, 0), w = bounds(wedge, 0), t = bounds(top, 0);
    // Instance matrices are single floats: closeness to 6 places.
    // The frame from the floor to under the top's low edge, the wedge from there to under its high edge.
    expect(f.min.y).toBeCloseTo(0.3, 6);
    expect(f.max.y).toBeCloseTo(0.3 + H - TOP_T, 6);
    expect(w.min.y).toBeCloseTo(0.3 + H - TOP_T, 6);
    expect(w.max.y).toBeCloseTo(1 + H - TOP_T, 6);
    expect([f.min.x, f.max.x, w.min.x, w.max.x].map((x) => Math.round(x * 100) / 100 + 0)).toEqual([0, 1, 0, 1]);
    // The wedge's high side is at the front edge (+x): its top-front corner is solid, its top-back corner is not.
    const g = wedge.geometry, m = new THREE.Matrix4(), p = new THREE.Vector3();
    wedge.getMatrixAt(0, m);
    let high = -Infinity;
    for (let k = 0; k < g.attributes.position.count; k++) {
      p.fromBufferAttribute(g.attributes.position, k).applyMatrix4(m);
      if (p.y > 1 + H - TOP_T - 1e-5) high = Math.max(high, p.x);
    }
    expect(high).toBeCloseTo(1, 6);
    expect(Math.min(...[0, 1].map((i) => bounds(frame, i).min.y))).toBeCloseTo(0.3, 6);
    // The top runs from the back edge's height to the front edge's.
    expect(t.min.y).toBeLessThan(0.3 + H + 1e-5);
    expect(t.max.y).toBeGreaterThan(1 + H - 1e-5);
    expect(bounds(frame, 1).min.y).toBeCloseTo(1, 6);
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
    expect(added).toHaveLength(7);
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

  it('draws a fork as a hub, with a chevron growing out of its ring toward each exit and never over it', () => {
    const { v } = view(), base = new Base();
    base.addBelt({ x: 0, y: 0, z: 0, dir: 0, fromKit: true, fork: true });
    lay(base, [[0, 0, 1, 0], [1, 0, 0, 1]]);
    const forkMarks = (time: number): THREE.Box3[] => {
      v.update(base, time);
      return Array.from({ length: v.meshes[2].count }, (_, i) => bounds(v.meshes[2], i)).filter((b, i) => {
        const p = at(v.meshes[2], i);
        return !b.isEmpty() && p.x > 0 && p.x < 0.999 && p.z > 0 && p.z < 0.999;
      });
    };
    v.sync(base);
    expect(v.meshes[6].count).toBe(1);
    expect(forkMarks(0.1 / T.belts.speed)).toHaveLength(0);
    for (const run of [0.2, 0.3, 0.45]) {
      const marks = forkMarks(run / T.belts.speed);
      expect(marks).toHaveLength(2);
      // Each one's tail stays off the ring's middle, on its own exit's side.
      for (const b of marks) expect(Math.max(b.min.x, b.min.z)).toBeGreaterThan(0.5 + 0.16);
    }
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

  it('draws an upright metre as two rails and buckets that climb with belt time, and leaves the flat meshes to flat metres', () => {
    const { v } = view(), base = new Base();
    v.warmed();
    for (let y = 0; y < 3; y++) base.addBelt({ x: 4, y, z: 4, dir: 1, fromKit: true, floor: 0, up: true });
    lay(base, [[5, 3, 4, 1]]);
    v.sync(base);
    const [frame, , , , rails, buckets] = v.meshes;
    expect(v.upCount).toBe(3);
    expect(frame.count).toBe(1);
    expect(rails.count).toBe(6);
    expect(bounds(rails, 0).max.y - bounds(rails, 0).min.y).toBeCloseTo(1, 6);
    v.update(base, 0);
    expect(buckets.count).toBe(6);
    const y0 = [0, 1, 2, 3, 4, 5].map((i) => at(buckets, i).y);
    v.update(base, 0.1);
    const y1 = [0, 1, 2, 3, 4, 5].map((i) => at(buckets, i).y);
    // Each bucket rises at the belts' speed.
    for (let i = 0; i < 6; i++) expect(y1[i] - y0[i]).toBeCloseTo(0.1 * T.belts.speed, 6);
  });

  it('the upright model is 1 m tall', () => {
    const box = new THREE.Box3().setFromObject(buildUpBeltMetre(new ModelMaterials()));
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(box.max.y).toBeCloseTo(1, 1);
  });

  it('puts each upright metre\'s rails to the sides of its facing, and wraps a bucket back to the bottom', () => {
    const { v } = view(), base = new Base();
    v.warmed();
    for (const dir of [0, 1, 2, 3] as Dir[]) base.addBelt({ x: 10 * dir, y: 0, z: 0, dir, fromKit: true, floor: 0, up: true });
    v.sync(base);
    const rails = v.meshes[4];
    // dir 0 carries +z: rails to ±x; dir 1 (+x): rails to ∓z.
    const a = at(rails, 0), b = at(rails, 1), c = at(rails, 2), d = at(rails, 3);
    expect(Math.abs(b.x - a.x)).toBeGreaterThan(0.6);
    expect(a.z).toBeCloseTo(b.z, 6);
    expect(Math.abs(d.z - c.z)).toBeGreaterThan(0.6);
    expect(c.x).toBeCloseTo(d.x, 6);
    // Half a gap on, a bucket is back near the bottom.
    v.update(base, 0);
    const before = at(v.meshes[5], 0).y;
    v.update(base, 0.5 / T.belts.speed);
    expect(at(v.meshes[5], 0).y).toBeCloseTo(before, 6);
  });

  it('grows with upright metres too', () => {
    const { v, added } = view(2), base = new Base();
    v.warmed();
    for (let y = 0; y < 9; y++) base.addBelt({ x: 0, y, z: 0, dir: 0, fromKit: true, floor: 0, up: true });
    v.update(base, 0);
    expect(v.capacity).toBeGreaterThanOrEqual(9);
    expect(added).toHaveLength(7);
    expect(v.meshes[4].count).toBe(18);
    expect(v.meshes[5].count).toBe(18);
  });
});
