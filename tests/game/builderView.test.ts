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

  it('is in the scene from the start, shown until the shaders are warm, then only once unloaded', () => {
    const added: { o: THREE.Object3D; key: string }[] = [];
    const v = new BuilderView((o, key) => void added.push({ o, key }), (o) => {
      const i = added.findIndex((a) => a.o === o);
      if (i >= 0) added.splice(i, 1);
    }, new ModelMaterials());
    expect(added).toEqual([{ o: v.model, key: MODULE_KEY }]);
    expect(v.model.visible).toBe(true);
    v.sync(null);
    expect(v.model.visible).toBe(true);
    v.warmed();
    expect(v.model.visible).toBe(false);
    v.sync({ x: 3, y: 1, z: 4, yaw: Math.PI });
    expect(v.model.visible).toBe(true);
    expect(v.model.position.toArray()).toEqual([3, 1, 4]);
    expect(v.model.rotation.y).toBeCloseTo(Math.PI, 9);
    v.dispose();
    expect(added).toEqual([]);
  });
});
