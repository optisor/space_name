import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODULES, MODULE_KINDS } from '../../src/data/modules';
import { ModelMaterials } from '../../src/game/itemModels';
import { buildModule, ghostMaterial, paintGhost, setLegs, setUnfold } from '../../src/game/moduleModels';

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
