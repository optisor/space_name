import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { MODULE_KEY } from '../../src/game/baseView';
import { BuilderView, buildBuilder } from '../../src/game/builderView';
import { ModelMaterials } from '../../src/game/itemModels';

describe('the builder unit model', () => {
  it('fits its box: 2 m wide, 1.6 m high, 1.4 m deep, on its floor', () => {
    const box = new THREE.Box3().setFromObject(buildBuilder(new ModelMaterials()), true), [w, h, d] = T.base.builder.size;
    expect(box.max.x - box.min.x).toBeLessThanOrEqual(w + 1e-6);
    expect(box.max.z - box.min.z).toBeLessThanOrEqual(d + 1e-6);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(box.max.y).toBeLessThanOrEqual(h + 1e-6);
  });

  it('is orange-yellow with a darker hopper and a blue solar panel, all from the shared materials', () => {
    const mats = new ModelMaterials(), g = buildBuilder(mats);
    const meshes: THREE.Mesh[] = [];
    g.traverse((c) => {
      if (c instanceof THREE.Mesh) meshes.push(c);
    });
    const colour = (m: THREE.Mesh) => (m.material as THREE.MeshStandardMaterial).color.getHex();
    const [body, , hopper, panel] = meshes;
    expect(colour(body)).toBe(0xd9a441);
    const lum = (hex: number) => ((hex >> 16) & 255) + ((hex >> 8) & 255) + (hex & 255);
    expect(lum(colour(hopper))).toBeLessThan(lum(colour(body)));
    expect(colour(panel) & 255).toBeGreaterThan((colour(panel) >> 16) & 255);
    for (const m of meshes) expect(mats.get((m.material as THREE.MeshStandardMaterial).color.getHex(), {
      metal: (m.material as THREE.MeshStandardMaterial).metalness, rough: (m.material as THREE.MeshStandardMaterial).roughness,
      glow: (m.material as THREE.MeshStandardMaterial).emissiveIntensity > 1 && (m.material as THREE.MeshStandardMaterial).emissive.getHex() !== 0,
    })).toBe(m.material);
  });

  it('is in the scene from the start, shown until the shaders are warm, then only once unloaded', () => {
    const added: { o: THREE.Object3D; key: string }[] = [];
    const v = new BuilderView((o, key) => void added.push({ o, key }), (o) => {
      const i = added.findIndex((a) => a.o === o);
      if (i >= 0) added.splice(i, 1);
    }, new ModelMaterials());
    // Its arm goes in with it, so the arm's meshes are in the scene when the shaders warm.
    expect(added).toEqual([{ o: v.model, key: MODULE_KEY }, { o: v.arm.root, key: MODULE_KEY }]);
    expect([v.model.visible, v.arm.root.visible]).toEqual([true, true]);
    v.sync(null);
    expect(v.model.visible).toBe(true);
    v.warmed();
    expect(v.model.visible).toBe(false);
    expect(v.arm.root.visible).toBe(false);
    v.sync({ x: 3, y: 1, z: 4, yaw: Math.PI });
    expect(v.model.visible).toBe(true);
    expect(v.arm.root.visible).toBe(true);
    expect(v.model.position.toArray()).toEqual([3, 1, 4]);
    expect(v.model.rotation.y).toBeCloseTo(Math.PI, 9);
    v.dispose();
    expect(added).toEqual([]);
  });
});
