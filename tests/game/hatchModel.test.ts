import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUILD_KINDS } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { ModelMaterials } from '../../src/game/itemModels';
import { BUILD_VIEW, buildHatch, ghostMaterial, paintGhost } from '../../src/game/moduleModels';

describe('the hatch model', () => {
  it('fits its two cells, standing on its floor, with a screen on each face', () => {
    const screen = new THREE.MeshBasicMaterial();
    const m = buildHatch(new ModelMaterials(), screen);
    const box = new THREE.Box3().setFromObject(m.root), [w, h, d] = T.base.hatch.size;
    expect(box.min.x).toBeGreaterThanOrEqual(-w / 2 - 1e-6);
    expect(box.max.x).toBeLessThanOrEqual(w / 2 + 1e-6);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(box.max.y).toBeLessThanOrEqual(h + 1e-6);
    expect(box.min.z).toBeGreaterThanOrEqual(-d / 2 - 1e-6);
    expect(box.max.z).toBeLessThanOrEqual(d / 2 + 1e-6);
    const [f, b] = m.screens;
    expect(f.material).toBe(screen);
    expect(b.material).toBe(screen);
    expect(f.position.z).toBeGreaterThan(0);
    expect(b.position.z).toBeLessThan(0);
  });

  it('paints as a ghost, and every build kind has a picture direction', () => {
    const m = buildHatch(new ModelMaterials()), mat = ghostMaterial();
    paintGhost(m, mat);
    m.root.traverse((c) => {
      if (c instanceof THREE.Mesh) expect(c.material).toBe(mat);
    });
    for (const k of BUILD_KINDS) expect(BUILD_VIEW[k]).toHaveLength(3);
  });
});
