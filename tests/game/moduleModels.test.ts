import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODULES, MODULE_KINDS } from '../../src/data/modules';
import { ModelMaterials } from '../../src/game/itemModels';
import { TUNING as T } from '../../src/data/tuning';
import { solidIn } from '../../src/game/baseShape';
import { MODULE_VIEW, buildModule, ghostMaterial, inward, outline, paintGhost, setLegs, setUnfold, sweep, tubeProfiles } from '../../src/game/moduleModels';

/** The floor slab under a module's walking floor (tuning base.slab). */
const B_SLAB = 0.2;

describe('module models', () => {
  it('builds every module within its size, on four legs, with its doors', () => {
    const mats = new ModelMaterials();
    for (const k of MODULE_KINDS) {
      const m = buildModule(k, mats);
      const d = MODULES[k];
      expect(m.legs).toHaveLength(4);
      expect(m.doors).toHaveLength(d.pressurised ? 2 : 0);
      expect(!!m.screen).toBe(k === 'habitat');
      const box = new THREE.Box3().setFromObject(m.body);
      expect(box.max.y).toBeLessThanOrEqual(d.height + 0.15);
      expect(box.min.y).toBeGreaterThanOrEqual(-B_SLAB - 0.05);
      expect(Math.max(box.max.x, -box.min.x)).toBeLessThanOrEqual(d.half.x + 0.15);
      expect(Math.max(box.max.z, -box.min.z)).toBeLessThanOrEqual(d.half.z + 0.15);
      expect(MODULE_VIEW[k]).toHaveLength(3);
      m.root.traverse((c) => {
        if (c instanceof THREE.Mesh && c !== m.screen) expect(c.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      });
    }
  });

  it('sets the legs and unfolds the body', () => {
    const m = buildModule('generator', new ModelMaterials());
    setLegs(m, [0.3, 0.6, 0.9, 1.2]);
    expect(m.legs.map((l) => l.scale.y)).toEqual([0.3, 0.6, 0.9, 1.2]);
    setUnfold(m, 0);
    expect(m.body.scale.y).toBeCloseTo(0.02, 9);
    setUnfold(m, 0.5);
    expect(m.body.scale.y).toBe(0.5);
    setUnfold(m, 2);
    expect(m.body.scale.y).toBe(1);
  });

  it('draws the habitat screen with the material it is given', () => {
    const screen = new THREE.MeshBasicMaterial();
    expect(buildModule('habitat', new ModelMaterials(), screen).screen?.material).toBe(screen);
  });

  it('paints a ghost in one see-through material that casts no shadow', () => {
    const m = buildModule('corridor', new ModelMaterials()), g = ghostMaterial();
    expect(g.transparent).toBe(true);
    expect(g.depthWrite).toBe(false);
    paintGhost(m, g);
    m.root.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        expect(c.material).toBe(g);
        expect(c.castShadow).toBe(false);
      }
    });
  });

  it('lines a tube all round its room: floor to wall, over the roof, down the other wall', () => {
    for (const k of ['corridor', 'airlock'] as const) {
      const d = MODULES[k], W = T.base.wall, { lining, hull } = tubeProfiles(k);
      const pts = outline(lining), xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      // From the floor at one wall round to the floor at the other: the collision shape's box room, corners rounded.
      expect(pts[0].toArray()).toEqual([d.half.x - W, 0]);
      expect(pts.at(-1)!.toArray()).toEqual([-(d.half.x - W), 0]);
      expect(Math.max(...xs)).toBeCloseTo(d.half.x - W, 9);
      expect(Math.min(...xs)).toBeCloseTo(-(d.half.x - W), 9);
      expect(Math.max(...ys)).toBeCloseTo(d.height - W, 9);
      // Anticlockwise, so the swept lining turned inward faces the room.
      let area = 0;
      for (let i = 0; i < pts.length; i++) area += pts[i].cross(pts[(i + 1) % pts.length]);
      expect(area).toBeGreaterThan(0);
      // The hull is the lining grown by the wall, standing on the slab.
      expect(hull.half).toBeCloseTo(d.half.x, 9);
      expect(hull.top).toBeCloseTo(d.height, 9);
      expect(hull.bottom).toBe(-T.base.slab);
    }
  });

  it('sweeps an outline facing out', () => {
    const square = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = sweep(square, 2, true).toNonIndexed();
    const p = g.getAttribute('position'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    expect(p.count).toBe(4 * 6);
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      c.fromBufferAttribute(p, i + 2);
      const n = b.clone().sub(a).cross(c.clone().sub(a)), mid = a.clone().add(b).add(c).divideScalar(3);
      expect(n.dot(mid.setZ(0))).toBeGreaterThan(0);
    }
    expect(sweep(square, 2, false).getIndex()!.count).toBe(3 * 6);
  });

  it('turns a geometry inside out', () => {
    const g = new THREE.BufferGeometry();
    g.setIndex([0, 1, 2, 3, 4, 5]);
    expect(Array.from(inward(g).getIndex()!.array)).toEqual([0, 2, 1, 3, 5, 4]);
  });
});

describe('tube ends', () => {
  /** The first drawn surface a ray along z from the tube's middle meets, leaving out the doors (an open door is hidden). */
  const hit = (m: ReturnType<typeof buildModule>, lx: number, h: number, dir: 1 | -1, far: number): boolean => {
    const ray = new THREE.Raycaster(new THREE.Vector3(lx, h, 0), new THREE.Vector3(0, 0, dir), 0, far);
    const doors = new Set<THREE.Object3D>(m.doors);
    return ray.intersectObject(m.root, true).some((i) => !doors.has(i.object));
  };

  it('draws an end wall where collision has one, open or shut, and a 1 m by 2 m doorway where it does not', () => {
    for (const k of ['corridor', 'airlock'] as const) {
      const m = buildModule(k, new ModelMaterials()), d = MODULES[k], W = T.base.wall;
      m.root.updateMatrixWorld(true);
      for (const dir of [1, -1] as const) {
        for (const lx of [-0.8, -0.7, -0.55, -0.45, -0.2, 0, 0.3, 0.45, 0.55, 0.7, 0.8]) {
          for (const h of [0.2, 1, 1.9]) {
            const solid = solidIn(k, [true, true], lx, h, dir * (d.half.z - W / 2));
            expect(hit(m, lx, h, dir, d.half.z + 0.2), `${k} lx ${lx} h ${h} dir ${dir}`).toBe(solid);
          }
        }
      }
      // The doors fill the doorway when shut.
      const ray = new THREE.Raycaster(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), 0, d.half.z + 0.2);
      expect(ray.intersectObjects(m.doors, true).length).toBeGreaterThan(0);
    }
  });
});
