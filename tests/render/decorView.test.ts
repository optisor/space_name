import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import type { DecorWorld } from '../../src/decor/scatter';
import { STRIDE } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { buildDecorMeshes, buildLooseMeshes, createDecorKit, geometryKey, hideInstance, pieceMatrix } from '../../src/render/decorView';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';

/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const rows = (...p: number[][]) => Float32Array.from(p.flat());
const rock = (x: number, size: number, shape = 0) => [x, 0, 0, size * 0.4, size * 0.3, 0, 0.5, 0.5, 1, KIND.rock, shape, 0, size, 0.1];
const column = (x: number) => [x, 0, 0, 0.4, 3, 0, 0, 0.5, 1, KIND.basalt, 0, 0, 3, 0];

describe('decor drawing (surface decor design, 12)', () => {
  const kit = createDecorKit(1, 'giant', createWorldUniforms(WORLD_LOOKS.giant));

  it('draws rocks with the old rock shapes, detail 0 under 1 m', () => {
    const a = rows(rock(0, 2, 2), rock(1, 0.5, 2));
    expect(geometryKey(a, 0)).toBe('rock:1:1');
    expect(geometryKey(a, STRIDE)).toBe('rock:1:0');
    expect(geometryKey(rows(column(0)), 0)).toBe('basalt');
  });

  it('places a rock at its drawn middle scaled by half its size, and a column on its foot scaled to its shape', () => {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    pieceMatrix(rows(rock(3, 2)), 0, null, m).decompose(p, q, s);
    expect([p.x, p.y, p.z]).toEqual([3, expect.closeTo(0.1, 5), 0]);
    expect(s.x).toBeCloseTo(1, 6);
    pieceMatrix(rows(column(5)), 0, null, m).decompose(p, q, s);
    expect([s.x, s.y, s.z].map((v) => Number(v.toFixed(5)))).toEqual([0.4, 3, 0.4]);
  });

  it('builds one instanced mesh per shape, skipping pieces under the ring\'s smallest size', () => {
    const a = rows(rock(0, 2, 1), rock(1, 2, 1), rock(2, 0.5, 1), column(3));
    const ids = Float64Array.from([10, 11, 12, 13]);
    expect(buildDecorMeshes(a, ids, kit, 0).map((d) => d.mesh.count).sort()).toEqual([1, 1, 2]);
    expect(buildDecorMeshes(a, ids, kit, 1).map((d) => d.mesh.count).sort()).toEqual([1, 2]);
  });

  it('hides a broken piece in place by zeroing its instance', () => {
    const meshes = buildDecorMeshes(rows(rock(0, 2, 1), rock(1, 2, 1)), Float64Array.from([10, 11]), kit, 0);
    expect(hideInstance(meshes, 11)).toBe(true);
    const m = new THREE.Matrix4();
    meshes[0].mesh.getMatrixAt(1, m);
    expect(m.elements.every((v) => v === 0)).toBe(true);
    expect(hideInstance(meshes, 99)).toBe(false);
  });

  it('reads the light grid in every material', () => {
    for (const m of Object.values(kit.materials)) expect(m.userData.lit).toBe(true);
  });
});

describe('wrecks and moved pieces (surface decor design, 12)', () => {
  const world = (): DecorWorld => ({
    seed: 3, typeId: 'moon', size: 4000, style: WORLD_LOOKS.moon.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
    height: () => 0, landforms: [], deposits: [], palette: [], pads: [{ x: 2000, z: 2000, radius: 20 }],
  });
  const kit = createDecorKit(1, 'moon', createWorldUniforms(WORLD_LOOKS.moon));
  const total = (m: { mesh: THREE.InstancedMesh }[]) => m.reduce((n, d) => n + d.mesh.count, 0);

  it('draws every live wreck, keeps a searched one and drops a broken one', () => {
    const f = new DecorField(world()), n = f.wreckIds().length;
    expect(n).toBeGreaterThan(0);
    const all = buildLooseMeshes(f, kit);
    expect(total(all)).toBe(n);
    expect(all.some((d) => d.mesh.geometry === kit.geos.wreck)).toBe(true);
    f.search(f.wreckIds()[0]);
    expect(total(buildLooseMeshes(f, kit))).toBe(n);
    f.breakGroup(f.wreckIds()[0]);
    expect(total(buildLooseMeshes(f, kit))).toBe(n - 1);
  });
});
