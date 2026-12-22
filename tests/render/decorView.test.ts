import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { drawPieces, newOuts } from '../../src/decor/mesh';
import type { DecorWorld } from '../../src/decor/scatter';
import { STRIDE } from '../../src/decor/shape';
import { shapeCode } from '../../src/decor/themes';
import { REGOLITH } from '../../src/geology/materials';
import {
  buildDecorMeshes, buildLooseMeshes, buildUniqueMeshes, createDecorKit, disposeDecorMesh, geometryKey, hideInstance, InstanceBatch, pieceMatrix,
  rollingMesh, VentPuffs, type DecorMesh,
} from '../../src/render/decorView';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';

/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const rows = (...p: number[][]) => Float32Array.from(p.flat());
const rock = (x: number, size: number, theme = 0) => [x, 0, 0, size * 0.4, size * 0.3, 0, 0.5, 0.5, 1, KIND.rock, shapeCode(0, theme), 0, size, 0.1];
const column = (x: number) => [x, 0, 0, 0.4, 3, 0, 0, 0.5, 1, KIND.basalt, 0, 0, 3, 0];
const merged = (a: Float32Array, ids: number[], kit: ReturnType<typeof createDecorKit>) => {
  const outs = newOuts();
  drawPieces(a, Float64Array.from(ids), kit.seed, kit.round, kit.paint, null, outs);
  return buildUniqueMeshes(outs, kit);
};

describe('decor drawing (procedural decor design, 4)', () => {
  const kit = createDecorKit(1, 'giant', createWorldUniforms(WORLD_LOOKS.giant));

  it('makes a pool of 100 shapes: per kind and theme, per side for geodes, two details for rock looks', () => {
    expect(kit.pool.size).toBe(100);
  });

  it('paints crags in the world\'s rock colour, as rocks', () => {
    expect(kit.paint.base(KIND.crag)).toEqual(kit.paint.base(KIND.rock));
    const a = rows(rock(0, 2, 1), rock(1, 0.5, 3));
    expect(geometryKey(a, 0)).toBe(`${KIND.rock}:1:0:1`);
    expect(geometryKey(a, STRIDE)).toBe(`${KIND.rock}:3:0:0`);
    expect(kit.pool.has(geometryKey(rows(column(0)), 0))).toBe(true);
  });

  it('gives far pool shapes their accent colour, so frost, rust and strata do not pop in at the ring', () => {
    // Each vertex colour is the tone alone (grey) without an accent; with one it leans toward accent over base.
    let tinted = 0;
    for (const geo of kit.pool.values()) {
      const c = geo.getAttribute('color');
      for (let v = 0; v < c.count; v++) if (Math.abs(c.getX(v) - c.getY(v)) > 0.02 || Math.abs(c.getY(v) - c.getZ(v)) > 0.02) { tinted++; break; }
    }
    expect(tinted).toBeGreaterThan(10);
  });

  it('places a pool rock at its drawn middle scaled by half its size, and a column on its foot scaled to its shape', () => {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    pieceMatrix(rows(rock(3, 2)), 0, null, m).decompose(p, q, s);
    expect([p.x, p.y, p.z]).toEqual([3, expect.closeTo(0.1, 5), 0]);
    expect(s.x).toBeCloseTo(1, 6);
    pieceMatrix(rows(column(5)), 0, null, m).decompose(p, q, s);
    expect([s.x, s.y, s.z].map((v) => Number(v.toFixed(5)))).toEqual([0.4, 3, 0.4]);
  });

  it('draws the middle and far rings instanced from the pool, one mesh per shape', () => {
    const a = rows(rock(0, 2, 1), rock(1, 2, 1), rock(2, 0.5, 1), column(3)), ids = Float64Array.from([10, 11, 12, 13]);
    const counts = (min: number) => buildDecorMeshes(a, ids, kit, min).map((d) => (d.mesh as THREE.InstancedMesh).count).sort();
    expect(counts(0)).toEqual([1, 1, 2]);
    expect(counts(1)).toEqual([1, 2]);
  });

  it('draws the near ring as one merged mesh per look, every piece its own shape', () => {
    const meshes = merged(rows(rock(0, 2), rock(1, 2), column(3)), [10, 11, 13], kit);
    expect(meshes).toHaveLength(1);
    const d = meshes[0], p = d.mesh.geometry.getAttribute('position');
    expect(Array.from(d.ids)).toEqual([10, 11, 13]);
    expect(Array.from(d.xz)).toEqual([0, 0, 1, 0, 3, 0]);
    expect(d.mesh.geometry.getAttribute('color').itemSize).toBe(3);
    // The two rocks have the same size and theme, 1 m apart, but not the same shape.
    let same = true;
    for (let v = 0; v < 42; v++) if (Math.abs(p.getX(v) + 1 - p.getX(v + 42)) > 1e-4 || Math.abs(p.getY(v) - p.getY(v + 42)) > 1e-4) same = false;
    expect(same).toBe(false);
  });

  it('gathers pool instances piece by piece as squares join, the same meshes as drawn at once', () => {
    const a = rows(rock(0, 2, 1), rock(1, 2, 1), rock(2, 0.5, 1), column(3)), ids = Float64Array.from([10, 11, 12, 13]);
    const batch = new InstanceBatch();
    for (let i = 0; i < 4; i++) batch.add(a, ids, i, 1);
    const late = batch.finish(kit), once = buildDecorMeshes(a, ids, kit, 1);
    const sig = (m: DecorMesh[]) => m.map((d) => [d.mesh.geometry.uuid, Array.from(d.ids), Array.from((d.mesh as THREE.InstancedMesh).instanceMatrix.array)]).sort();
    expect(sig(late)).toEqual(sig(once));
    expect(new InstanceBatch().finish(kit)).toEqual([]);
  });

  it('bounds a merged mesh from the pieces\' box, every vertex inside, without walking the vertices', () => {
    const [d] = merged(rows(rock(0, 2), rock(9, 2), column(3)), [10, 11, 13], kit), g = d.mesh.geometry, p = g.getAttribute('position'), v = new THREE.Vector3();
    expect(g.boundingSphere).not.toBeNull();
    for (let i = 0; i < p.count; i++) expect(g.boundingSphere!.distanceToPoint(v.fromBufferAttribute(p, i))).toBeLessThanOrEqual(1e-5);
    expect(g.boundingSphere!.radius).toBeLessThan(8);
  });

  it('hides a broken piece in place: an instance zeroed, or a merged piece\'s triangles folded to one point', () => {
    const inst = buildDecorMeshes(rows(rock(0, 2), rock(1, 2)), Float64Array.from([10, 11]), kit, 0);
    expect(hideInstance(inst, 11)).toBe(true);
    const m = new THREE.Matrix4();
    (inst[0].mesh as THREE.InstancedMesh).getMatrixAt(1, m);
    expect(m.elements.every((v) => v === 0)).toBe(true);
    const [d] = merged(rows(rock(0, 2), rock(1, 2)), [10, 11], kit), idx = d.mesh.geometry.index!.array as Uint32Array;
    const s = d.ranges![2], n = d.ranges![3], before = Array.from(idx.subarray(0, s));
    expect(hideInstance([d], 11)).toBe(true);
    expect(new Set(idx.subarray(s, s + n)).size).toBe(1);
    expect(Array.from(idx.subarray(0, s))).toEqual(before);
    expect(hideInstance([d], 99)).toBe(false);
  });

  it('frees a merged mesh\'s own geometry, never a pool shape', () => {
    const [own] = merged(rows(rock(0, 2)), [10], kit), [inst] = buildDecorMeshes(rows(rock(0, 2)), Float64Array.from([10]), kit, 0);
    let freed = 0;
    own.mesh.geometry.addEventListener('dispose', () => freed++);
    inst.mesh.geometry.addEventListener('dispose', () => (freed += 10));
    disposeDecorMesh(own);
    disposeDecorMesh(inst);
    expect(freed).toBe(1);
  });

  it('gives a rolling piece its own small mesh, in its own frame', () => {
    const g = rollingMesh(rows(rock(5, 2)), 0, 10, kit);
    expect(g.children).toHaveLength(1);
    expect(new THREE.Box3().setFromObject(g).max.x).toBeLessThan(1.5);
  });

  it('reads the light grid and vertex colours in every material; a shadow material on curved worlds only', () => {
    for (const m of kit.materials) {
      expect(m.userData.lit).toBe(true);
      expect(m.vertexColors).toBe(true);
    }
    expect(kit.depth).toBeNull();
    expect(createDecorKit(3, 'asteroid', createWorldUniforms(WORLD_LOOKS.asteroid)).depth).not.toBeNull();
  });
});

describe('wrecks and moved pieces (surface decor design, 12)', () => {
  const world = (): DecorWorld => ({
    seed: 3, typeId: 'moon', size: 4000, style: WORLD_LOOKS.moon.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
    height: () => 0, landforms: [], deposits: [], palette: [], pads: [{ x: 2000, z: 2000, radius: 20 }],
  });
  const kit = createDecorKit(1, 'moon', createWorldUniforms(WORLD_LOOKS.moon));
  const count = (m: DecorMesh[]) => new Set(m.flatMap((d) => Array.from(d.ids))).size;

  it('draws every live wreck, keeps a searched one and drops a broken one', () => {
    const f = new DecorField(world()), n = f.wreckIds().length;
    expect(n).toBeGreaterThan(0);
    expect(count(buildLooseMeshes(f, kit))).toBe(n);
    f.search(f.wreckIds()[0]);
    expect(count(buildLooseMeshes(f, kit))).toBe(n);
    f.breakGroup(f.wreckIds()[0]);
    expect(count(buildLooseMeshes(f, kit))).toBe(n - 1);
    expect(count(buildLooseMeshes(f, kit, 0, 0, Infinity, (id) => id === f.wreckIds()[1]))).toBe(n - 2);
  });
});

describe('vent puffs', () => {
  it('draws each puff with one shared soft round texture, freed with them', () => {
    const scene = new THREE.Scene(), puffs = new VentPuffs(scene);
    const sprites = scene.children.filter((c): c is THREE.Sprite => c instanceof THREE.Sprite);
    expect(sprites.length).toBeGreaterThan(0);
    const map = sprites[0].material.map;
    expect(map).toBeTruthy();
    for (const s of sprites) {
      expect(s.material.map).toBe(map);
      expect(s.material.transparent).toBe(true);
      expect(s.material.depthWrite).toBe(false);
    }
    // Opaque-ish in the middle, clear at the edge.
    const img = map!.image as { data: Uint8Array; width: number; height: number }, w = img.width, h = img.height;
    const alpha = (x: number, y: number) => img.data[(y * w + x) * 4 + 3];
    expect(alpha(w / 2, h / 2)).toBeGreaterThan(200);
    expect(alpha(0, 0)).toBe(0);
    expect(alpha(0, h / 2)).toBeLessThan(10);
    let freed = 0;
    map!.addEventListener('dispose', () => freed++);
    puffs.dispose();
    expect(freed).toBe(1);
  });
});
