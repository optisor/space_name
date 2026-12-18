import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODULES, MODULE_KINDS } from '../../src/data/modules';
import { ModelMaterials } from '../../src/game/itemModels';
import { TUNING as T } from '../../src/data/tuning';
import { buildLiftCage, buildLiftRun, buildModule, ghostMaterial, paintGhost, setLegs, setUnfold } from '../../src/game/moduleModels';

describe('machine models', () => {
  it("builds every machine within its size (a source's mast aside), on four legs, in the shared materials", () => {
    const mats = new ModelMaterials();
    for (const k of MODULE_KINDS) {
      const m = buildModule(k, mats), d = MODULES[k];
      expect(m.legs).toHaveLength(4);
      const box = new THREE.Box3();
      for (const c of m.body.children) if (c.name !== 'mast') box.expandByObject(c);
      expect(!!m.body.getObjectByName('mast')).toBe(k === 'solar' || k === 'battery');
      expect(box.max.y).toBeLessThanOrEqual(d.height + 0.15);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
      expect(Math.max(box.max.x, -box.min.x)).toBeLessThanOrEqual(d.half.x + 0.15);
      expect(Math.max(box.max.z, -box.min.z)).toBeLessThanOrEqual(d.half.z + 0.15);
      m.root.traverse((c) => {
        if (c instanceof THREE.Mesh) expect(c.material).toBeInstanceOf(THREE.MeshStandardMaterial);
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

  it('paints a ghost in one see-through material that casts no shadow', () => {
    const m = buildModule('generator', new ModelMaterials()), g = ghostMaterial();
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
});

describe('lift models', () => {
  const meshes = (o: THREE.Object3D): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    o.traverse((c) => void (c instanceof THREE.Mesh && out.push(c)));
    return out;
  };
  const size = (m: THREE.Mesh) => new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());

  it("builds a big lift's run as 4 rails at its 2 × 2's outer corners, as thin as the small one's", () => {
    const mats = new ModelMaterials();
    const small = meshes(buildLiftRun(mats, 5)), big = meshes(buildLiftRun(mats, 5, 2));
    expect(big).toHaveLength(4);
    for (const r of big) {
      expect(Math.abs(r.position.x)).toBeCloseTo(1 - T.lift.post / 2, 9);
      expect(Math.abs(r.position.z)).toBeCloseTo(1 - T.lift.post / 2, 9);
      expect(size(r).x).toBeCloseTo(size(small[0]).x, 6);
      expect(size(r).y).toBeCloseTo(5, 5);
    }
    expect(new Set(big.map((r) => `${Math.sign(r.position.x)},${Math.sign(r.position.z)}`)).size).toBe(4);
    // The same materials as the small one: nothing new.
    expect(big[0].material).toBe(small[0].material);
  });

  it("builds a big lift's cage with a 2 × 2 floor and its 4 posts at the outer corners", () => {
    const mats = new ModelMaterials();
    const cage = buildLiftCage(mats, 2), small = buildLiftCage(mats);
    const box = new THREE.Box3().setFromObject(cage);
    expect(box.min.x).toBeCloseTo(-1, 6);
    expect(box.max.z).toBeCloseTo(1, 6);
    const floor = meshes(cage).find((m) => Math.abs(m.position.y - T.lift.deck + T.lift.floor / 2) < 1e-9)!;
    // Its top stands deck over the cage's height, never level with the ground at the bottom stop (which flickered).
    expect(T.lift.deck).toBeGreaterThan(0);
    expect(floor.position.y + size(floor).y / 2).toBeCloseTo(T.lift.deck, 6);
    expect(size(floor).x).toBeCloseTo(2, 5);
    expect(size(floor).z).toBeCloseTo(2, 5);
    const posts = meshes(cage).filter((m) => Math.abs(size(m).y - T.lift.cageHeight) < 1e-5);
    expect(posts).toHaveLength(4);
    for (const p of posts) expect(Math.abs(p.position.x)).toBeCloseTo(1 - T.lift.post / 2, 9);
    expect(new Set(meshes(cage).map((m) => m.material))).toEqual(new Set(meshes(small).map((m) => m.material)));
  });
});
